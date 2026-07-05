import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../plugins/supabase';
import { verifyAuth } from '../plugins/auth';

const sessionSchema = z.object({
  access_token: z.string(),
});

export async function authRoutes(app: FastifyInstance) {
  /**
   * POST /auth/session
   * Validates the Supabase JWT, upserts the user row, returns the user profile.
   */
  app.post('/session', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id, email } = request.user;

    // Upsert user row (the DB trigger handles this on first sign-up,
    // but we do it here too for server-selected flows)
    const { data: user, error } = await supabaseAdmin
      .from('users')
      .upsert(
        { id, email },
        { onConflict: 'id', ignoreDuplicates: true }
      )
      .select()
      .single();

    if (error && error.code !== '23505') {
      // 23505 = unique violation (the row already existed) — that's fine
      return reply.status(500).send({ error: error.message });
    }

    // Fetch the full user profile
    const { data: profile } = await supabaseAdmin
      .from('users')
      .select('*')
      .eq('id', id)
      .single();

    return reply.send({ user: profile });
  });
}
