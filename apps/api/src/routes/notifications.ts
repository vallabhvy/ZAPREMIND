import { FastifyInstance } from 'fastify';
import { supabaseAdmin } from '../plugins/supabase';
import { verifyAuth } from '../plugins/auth';

export async function notificationsRoutes(app: FastifyInstance) {
  /**
   * GET /notifications
   * Return notification history for the authenticated user (last 100 entries).
   */
  app.get('/', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { limit = '50', offset = '0' } = request.query as {
      limit?: string;
      offset?: string;
    };

    const { data, error, count } = await supabaseAdmin
      .from('notification_log')
      .select('*, stores(id, name, address)', { count: 'exact' })
      .eq('user_id', userId)
      .order('fired_at', { ascending: false })
      .range(parseInt(offset, 10), parseInt(offset, 10) + parseInt(limit, 10) - 1);

    if (error) return reply.status(500).send({ error: error.message });

    return reply.send({
      notifications: data,
      total: count,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    });
  });

  /**
   * PATCH /notifications/:id/action
   * Record the user's action on a notification (bought / snoozed / dismissed).
   */
  app.patch('/:id/action', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { id } = request.params as { id: string };
    const { action } = request.body as { action: string };

    const validActions = ['bought', 'snoozed', 'dismissed', 'ignored'];
    if (!validActions.includes(action)) {
      return reply.status(400).send({ error: `action must be one of: ${validActions.join(', ')}` });
    }

    const { data, error } = await supabaseAdmin
      .from('notification_log')
      .update({ action, action_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.send({ notification: data });
  });
}
