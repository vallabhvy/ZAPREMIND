console.log('🚀 API loading...');
import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';

import { authRoutes } from './routes/auth';
import { listsRoutes } from './routes/lists';
import { itemsRoutes } from './routes/items';
import { storesRoutes } from './routes/stores';
import { locationRoutes } from './routes/location';
import { notificationsRoutes } from './routes/notifications';
import { startGeofenceWorker } from './workers/geofenceWorker';

const app = Fastify({
  logger: true,
});

async function start() {
  console.log('🚀 Starting server sequence...');
  // ── Plugins ──────────────────────────────────────────────────────
  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    redis: process.env.UPSTASH_REDIS_REST_URL ? undefined : undefined, // use default in-memory for dev
  });

  // ── Routes ───────────────────────────────────────────────────────
  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(listsRoutes, { prefix: '/lists' });
  await app.register(itemsRoutes, { prefix: '/items' });
  await app.register(storesRoutes, { prefix: '/stores' });
  await app.register(locationRoutes, { prefix: '/location' });
  await app.register(notificationsRoutes, { prefix: '/notifications' });

  // ── Health check ─────────────────────────────────────────────────
  app.get('/', async () => {
  return { 
    message: 'Welcome to ZapRemind API',
    status: 'online',
    docs: 'Check /health for system status'
  };
});

app.get('/health', async () => {
    return { status: 'ok', service: 'ZapRemind-API' };
  });

  // ── Start workers ────────────────────────────────────────────────
  if (process.env.UPSTASH_REDIS_REST_URL) {
    startGeofenceWorker();
    app.log.info('BullMQ geofence worker started');
  } else {
    app.log.warn('Redis not configured — BullMQ worker disabled (set UPSTASH_REDIS_REST_URL)');
  }

  // ── Start server ─────────────────────────────────────────────────
  const port = parseInt(process.env.PORT ?? '3000', 10);

  try {
    await app.listen({ port, host: '0.0.0.0' });
    console.log(`🛒 ZapRemind API running on http://localhost:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
