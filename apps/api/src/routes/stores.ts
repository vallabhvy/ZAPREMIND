import { FastifyInstance } from 'fastify';
import { supabaseAdmin } from '../plugins/supabase';
import { verifyAuth } from '../plugins/auth';
import { findNearbyStores, getPlaceDetails } from '../lib/places';
import { googleTypesToItemCategories } from '../lib/categoryMap';

const STORE_CACHE_TTL_DAYS = 7;

export async function storesRoutes(app: FastifyInstance) {
  /**
   * GET /stores/nearby?lat=&lng=&radius=
   * Returns stores near the given coordinates. Uses PostGIS cache;
   * refreshes from Google Places if cache is stale or cold.
   */
  app.get('/nearby', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { lat, lng, radius = '500' } = request.query as {
      lat?: string;
      lng?: string;
      radius?: string;
    };

    if (!lat || !lng) {
      return reply.status(400).send({ error: 'lat and lng query params are required' });
    }

    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    const radiusNum = Math.min(parseInt(radius, 10), 2000); // max 2km

    if (isNaN(latNum) || isNaN(lngNum)) {
      return reply.status(400).send({ error: 'lat and lng must be valid numbers' });
    }

    // 1. Check PostGIS cache (Public stores + User's private stores)
    // We'll query stores where owner_id is NULL (public) OR owner_id is the user
    const { data: cached, error: cacheError } = await supabaseAdmin
      .rpc('stores_within_radius', {
        lat: latNum,
        lng: lngNum,
        radius_m: radiusNum,
      });

    if (cacheError) {
      console.error('❌ Nearby stores RPC error:', cacheError.message);
    }

    // Filter results to include public stores or user's own stores
    const filteredCached = (cached ?? []).filter(
      (s: any) => !s.owner_id || s.owner_id === userId
    );

    const staleCutoff = new Date();
    staleCutoff.setDate(staleCutoff.getDate() - STORE_CACHE_TTL_DAYS);

    const freshStores = (filteredCached ?? []).filter(
      (s: { last_fetched: string }) => new Date(s.last_fetched) > staleCutoff
    );

    // If we have enough fresh results, return them
    if (freshStores.length >= 5) {
      return reply.send({ stores: freshStores, source: 'cache' });
    }

    // 2. Fetch from Google Places and upsert if we have an API key
    if (process.env.GOOGLE_PLACES_API_KEY) {
      try {
        const places = await findNearbyStores(latNum, lngNum, radiusNum);

        if (places.length > 0) {
          const storeRows = places.map((p) => ({
            google_place_id: p.place_id,
            name: p.name,
            address: p.vicinity,
            location: `POINT(${p.geometry.location.lng} ${p.geometry.location.lat})`,
            types: p.types ?? [],
            item_categories: googleTypesToItemCategories(p.types ?? []),
            last_fetched: new Date().toISOString(),
          }));

          await supabaseAdmin
            .from('stores')
            .upsert(storeRows, { onConflict: 'google_place_id' });
        }
      } catch (err) {
        app.log.error(err, 'Google Places API error');
      }
    }

    // 3. Final re-query to get combined data (Cache + Google + Private)
    const { data: refreshed } = await supabaseAdmin.rpc('stores_within_radius', {
      lat: latNum,
      lng: lngNum,
      radius_m: radiusNum,
    });

    const finalResults = (refreshed ?? []).filter(
      (s: any) => !s.owner_id || s.owner_id === userId
    );

    return reply.send({ stores: finalResults, source: 'refresh' });
  });

  /**
   * POST /stores
   * Create a custom/private store
   */
  app.post('/', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { name, address, lat, lng, item_categories = [] } = request.body as {
      name: string;
      address?: string;
      lat: number;
      lng: number;
      item_categories?: string[];
    };

    if (!name || isNaN(lat) || isNaN(lng)) {
      return reply.status(400).send({ error: 'name, lat, and lng are required' });
    }

    const { data, error } = await supabaseAdmin
      .from('stores')
      .insert({
        name,
        address,
        location: `POINT(${lng} ${lat})`,
        item_categories,
        owner_id: userId,
        last_fetched: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.error('❌ Create store error:', error.message);
      return reply.status(500).send({ error: error.message });
    }

    return reply.status(201).send({ store: data });
  });

  /**
   * GET /stores/:id
   * Return store details. Fetches opening hours from Google Places if needed.
   */
  app.get('/:id', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const { data: store, error } = await supabaseAdmin
      .from('stores')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !store) return reply.status(404).send({ error: 'Store not found' });

    // Fetch opening hours from Google Places if we don't have them or they're stale
    if (!store.opening_hours && store.google_place_id && process.env.GOOGLE_PLACES_API_KEY) {
      try {
        const details = await getPlaceDetails(store.google_place_id);
        if (details?.opening_hours) {
          await supabaseAdmin
            .from('stores')
            .update({ opening_hours: details.opening_hours })
            .eq('id', id);
          store.opening_hours = details.opening_hours;
        }
      } catch (err) {
        app.log.warn(err, 'Failed to fetch place details for opening hours');
      }
    }

    return reply.send({ store });
  });

  /**
   * POST /stores/:id/confirm
   * Community inventory confirmation: did this store have item X?
   */
  app.post('/:id/confirm', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { id: storeId } = request.params as { id: string };
    const { item_name, item_category, confirmed } = request.body as {
      item_name: string;
      item_category?: string;
      confirmed: boolean;
    };

    if (!item_name || confirmed === undefined) {
      return reply.status(400).send({ error: 'item_name and confirmed are required' });
    }

    const { data, error } = await supabaseAdmin
      .from('store_inventory')
      .insert({
        store_id: storeId,
        item_name,
        item_category,
        confirmed,
        confirmed_by: userId,
      })
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.status(201).send({ confirmation: data });
  });
}
