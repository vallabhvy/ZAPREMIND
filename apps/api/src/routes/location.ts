import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../plugins/supabase';
import { verifyAuth } from '../plugins/auth';
import { geofenceQueue } from '../workers/geofenceWorker';

const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().optional(),
  timestamp: z.number().optional(),
});

// In-memory rate limiter per user (1 update/minute) — in production use Redis
const lastUpdateTime = new Map<string, number>();
const RATE_LIMIT_MS = 60_000;

export async function locationRoutes(app: FastifyInstance) {
  /**
   * POST /location/update
   * Receive a location ping from the client.
   * Rate limited to 1 request per minute per user.
   * Enqueues a geofence check job in BullMQ.
   */
  app.post('/update', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;

    const parse = locationSchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ error: parse.error.flatten() });

    const { latitude, longitude } = parse.data;

    // Rate limit check
    const lastTime = lastUpdateTime.get(userId) ?? 0;
    const now = Date.now();
    if (now - lastTime < RATE_LIMIT_MS) {
      return reply.status(429).send({
        error: 'Too many requests',
        retryAfter: Math.ceil((RATE_LIMIT_MS - (now - lastTime)) / 1000),
      });
    }
    lastUpdateTime.set(userId, now);

    // Enqueue geofence check job (fire and forget)
    if (geofenceQueue) {
      await geofenceQueue.add('check-geofence', {
        userId,
        latitude,
        longitude,
        timestamp: parse.data.timestamp ?? now,
      });
    }

    return reply.status(202).send({ status: 'queued' });
  });
}
