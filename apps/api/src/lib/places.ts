import { Client, PlaceType1, PlaceType2 } from '@googlemaps/google-maps-services-js';

const client = new Client({});

export interface PlaceSummary {
  place_id: string;
  name: string;
  vicinity: string;
  types: string[];
  geometry: {
    location: { lat: number; lng: number };
  };
  opening_hours?: { open_now?: boolean };
  rating?: number;
}

/**
 * Search for stores nearby a given coordinate using Google Places Nearby Search.
 */
export async function findNearbyStores(
  lat: number,
  lng: number,
  radiusMeters: number = 500
): Promise<PlaceSummary[]> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY!;

  const response = await client.placesNearby({
    params: {
      location: { lat, lng },
      radius: radiusMeters,
      type: 'store' as PlaceType1,
      key: apiKey,
    },
  });

  if (response.data.status !== 'OK' && response.data.status !== 'ZERO_RESULTS') {
    throw new Error(`Google Places API error: ${response.data.status}`);
  }

  return (response.data.results ?? []).map((place) => ({
    place_id: place.place_id ?? '',
    name: place.name ?? '',
    vicinity: place.vicinity ?? '',
    types: (place.types as string[]) ?? [],
    geometry: {
      location: {
        lat: place.geometry?.location.lat ?? 0,
        lng: place.geometry?.location.lng ?? 0,
      },
    },
    opening_hours: place.opening_hours ? { open_now: place.opening_hours.open_now } : undefined,
    rating: place.rating,
  }));
}

export interface PlaceDetails {
  place_id: string;
  name: string;
  opening_hours?: {
    open_now?: boolean;
    periods?: Array<{
      open: { day: number; time: string };
      close: { day: number; time: string };
    }>;
    weekday_text?: string[];
  };
  formatted_address?: string;
  formatted_phone_number?: string;
  website?: string;
}

/**
 * Fetch detailed information for a specific place (including opening hours).
 */
export async function getPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY!;

  const response = await client.placeDetails({
    params: {
      place_id: placeId,
      fields: ['place_id', 'name', 'opening_hours', 'formatted_address', 'formatted_phone_number', 'website'],
      key: apiKey,
    },
  });

  if (response.data.status !== 'OK') return null;

  const p = response.data.result;
  return {
    place_id: p.place_id ?? placeId,
    name: p.name ?? '',
    opening_hours: p.opening_hours as PlaceDetails['opening_hours'],
    formatted_address: p.formatted_address,
    formatted_phone_number: p.formatted_phone_number,
    website: p.website,
  };
}

/**
 * Check if a store is currently open given its opening_hours JSONB.
 */
export function isStoreOpenNow(openingHours: PlaceDetails['opening_hours'] | null): boolean {
  if (!openingHours) return true; // assume open if we don't have data
  return openingHours.open_now !== false;
}
