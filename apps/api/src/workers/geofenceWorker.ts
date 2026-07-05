import { Worker, Queue, type ConnectionOptions } from 'bullmq';
import IORedis from 'ioredis';
import { supabaseAdmin } from '../plugins/supabase';
import { isStoreOpenNow } from '../lib/places';
import { storeServesCategory } from '../lib/categoryMap';
import { sendShoppingReminder } from '../lib/expoPush';

// ── Redis connection ──────────────────────────────────────────────────────────
let redis: IORedis | null = null;
export let geofenceQueue: Queue | null = null;

function getRedisClient(): IORedis {
  if (!redis) {
    redis = new IORedis(process.env.UPSTASH_REDIS_REST_URL!, {
      password: process.env.UPSTASH_REDIS_REST_TOKEN,
      tls: { rejectUnauthorized: false },
      maxRetriesPerRequest: null,
    });
  }
  return redis;
}

export function startGeofenceWorker(): void {
  // BullMQ bundles its own ioredis types; cast avoids duplicate-version mismatch at compile time.
  const connection = getRedisClient() as unknown as ConnectionOptions;
  geofenceQueue = new Queue('geofence-check', { connection });

  const worker = new Worker(
    'geofence-check',
    async (job) => {
      const { userId, latitude, longitude } = job.data as {
        userId: string;
        latitude: number;
        longitude: number;
        timestamp: number;
      };

      await processGeofenceCheck(userId, latitude, longitude);
    },
    {
      connection,
      concurrency: 10,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Geofence Worker] Job ${job?.id} failed:`, err);
  });

  worker.on('completed', (job) => {
    console.log(`[Geofence Worker] Job ${job.id} completed`);
  });
}

// ── Core geofence check logic ─────────────────────────────────────────────────

async function processGeofenceCheck(
  userId: string,
  latitude: number,
  longitude: number
): Promise<void> {
  // 1. Get user's active shopping items (and their push token from settings)
  const { data: user } = await supabaseAdmin
    .from('users')
    .select('settings')
    .eq('id', userId)
    .single();

  const radiusM: number = (user?.settings as { radius_m?: number })?.radius_m ?? 300;
  const pushToken: string | undefined = (user?.settings as { push_token?: string })?.push_token;

  if (!pushToken) return; // Can't notify without a push token

  // 2. Get user's active lists and items
  const { data: lists } = await supabaseAdmin
    .from('lists')
    .select('id')
    .eq('owner_id', userId);

  if (!lists?.length) return;

  const listIds = lists.map((l) => l.id);

  const { data: activeItems } = await supabaseAdmin
    .from('items')
    .select('id, name, category, preferred_store_id, snoozed_until, status')
    .in('list_id', listIds)
    .eq('status', 'active')
    .or(`status.eq.snoozed,snoozed_until.lt.${new Date().toISOString()}`);

  if (!activeItems?.length) return;

  // Filter out items that are still snoozed
  const eligibleItems = activeItems.filter((item) => {
    if (item.status === 'snoozed' && item.snoozed_until) {
      return new Date(item.snoozed_until) < new Date();
    }
    return true;
  });

  if (!eligibleItems.length) return;

  // 3. Find stores within the user's radius using PostGIS
  const { data: nearbyStores } = await supabaseAdmin.rpc('stores_within_radius', {
    lat: latitude,
    lng: longitude,
    radius_m: radiusM,
  });

  if (!nearbyStores?.length) return;

  // 4. For each store, find matching items and check deduplication
  const now = new Date();
  const dedupeWindow = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 24 hours ago

  for (const store of nearbyStores) {
    // Check if store is open
    const isOpen = isStoreOpenNow(store.opening_hours);
    if (!isOpen) continue;

    const storeCategories: string[] = store.item_categories ?? [];

    for (const item of eligibleItems) {
      // Skip if item has a preferred store and this isn't it
      if (item.preferred_store_id && item.preferred_store_id !== store.id) continue;

      // Check if this store carries the item's category
      if (!storeServesCategory(storeCategories, item.category ?? 'other')) continue;

      // Deduplication: check if we already fired for this item+store in the last 24h
      const { data: recentNotif } = await supabaseAdmin
        .from('notification_log')
        .select('id')
        .eq('user_id', userId)
        .eq('item_id', item.id)
        .eq('store_id', store.id)
        .gte('fired_at', dedupeWindow.toISOString())
        .limit(1)
        .single();

      if (recentNotif) continue; // Already notified recently

      // 5. Write notification log entry
      const { data: logEntry } = await supabaseAdmin
        .from('notification_log')
        .insert({
          user_id: userId,
          item_id: item.id,
          store_id: store.id,
          item_name: item.name,
          store_name: store.name,
          fired_at: now.toISOString(),
        })
        .select()
        .single();

      if (!logEntry) continue;

      // 6. Send push notification
      await sendShoppingReminder({
        pushToken,
        itemName: item.name,
        storeName: store.name,
        itemId: item.id,
        storeId: store.id,
        notificationLogId: logEntry.id,
      });
    }
  }
}
