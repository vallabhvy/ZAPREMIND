import { FastifyRequest, FastifyReply } from 'fastify';
import { createClient } from '@supabase/supabase-js';

export interface UserPayload {
  id: string;
  email: string | undefined;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: UserPayload;
  }
}

/**
 * Verify the Supabase JWT in the Authorization header.
 * Attach req.user = { id, email } on success.
 */
export async function verifyAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!
  );

  try {
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      console.error('❌ verifyAuth error:', error?.message || 'No user found');
      return reply.status(401).send({ error: error?.message || 'Invalid or expired token' });
    }

    request.user = {
      id: data.user.id,
      email: data.user.email,
    };
    console.log('✅ verifyAuth success for user:', data.user.id);
  } catch (err) {
    console.error('🚨 verifyAuth exception:', err);
    return reply.status(500).send({ error: 'Internal server error during auth' });
  }
}
