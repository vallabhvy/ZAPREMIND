import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../plugins/supabase';
import { verifyAuth } from '../plugins/auth';

const createListSchema = z.object({
  name: z.string().min(1).max(100).default('My List'),
});

export async function listsRoutes(app: FastifyInstance) {
  /**
   * GET /lists
   * Return all lists owned by the authenticated user.
   */
  app.get('/', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;

    console.log(`🔍 Fetching lists for user: ${userId}`);
    const { data, error } = await supabaseAdmin
      .from('lists')
      .select('*, items(count)')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Fetch lists error:', error.message);
      return reply.status(500).send({ error: error.message });
    }
    console.log(`✅ Found ${data?.length || 0} lists`);
    return reply.send({ lists: data });
  });

  /**
   * POST /lists
   * Create a new list for the authenticated user.
   */
  app.post('/', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const parse = createListSchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ error: parse.error.flatten() });

    // Also create a default list if this user has none yet
    const { data, error } = await supabaseAdmin
      .from('lists')
      .insert({ owner_id: userId, name: parse.data.name })
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.status(201).send({ list: data });
  });

  /**
   * DELETE /lists/:id
   */
  app.delete('/:id', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { id } = request.params as { id: string };

    const { error } = await supabaseAdmin
      .from('lists')
      .delete()
      .eq('id', id)
      .eq('owner_id', userId);

    if (error) return reply.status(500).send({ error: error.message });
    return reply.status(204).send();
  });
}
