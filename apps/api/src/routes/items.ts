import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../plugins/supabase';
import { verifyAuth } from '../plugins/auth';
import { inferCategory } from '../lib/categoryMap';

const ITEM_STATUS = ['active', 'snoozed', 'bought', 'archived'] as const;

const createItemSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().optional(),
  quantity: z.string().optional(),
  notes: z.string().optional(),
  preferred_store_id: z.string().uuid().optional(),
});

const updateItemSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  status: z.enum(ITEM_STATUS).optional(),
  category: z.string().optional(),
  quantity: z.string().optional(),
  notes: z.string().optional(),
  preferred_store_id: z.string().uuid().nullable().optional(),
  snoozed_until: z.string().datetime().nullable().optional(),
});

export async function itemsRoutes(app: FastifyInstance) {
  /**
   * GET /items/:listId  (mounted under /lists/:listId/items in index.ts)
   * Return items in a list, filtered by status if provided.
   */
  app.get('/lists/:listId/items', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { listId } = request.params as { listId: string };
    const { status } = request.query as { status?: string };

    // Verify the user owns this list
    const { data: list } = await supabaseAdmin
      .from('lists')
      .select('id')
      .eq('id', listId)
      .eq('owner_id', userId)
      .single();

    if (!list) return reply.status(404).send({ error: 'List not found' });

    let query = supabaseAdmin
      .from('items')
      .select('*, stores(id, name, address)')
      .eq('list_id', listId)
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    } else {
      // Default: return active + snoozed items (not archived)
      query = query.in('status', ['active', 'snoozed']);
    }

    const { data, error } = await query;
    if (error) return reply.status(500).send({ error: error.message });
    return reply.send({ items: data });
  });

  /**
   * POST /lists/:listId/items
   * Add a new item to a list. Auto-categorises using keyword lookup.
   */
  app.post('/lists/:listId/items', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { listId } = request.params as { listId: string };

    const parse = createItemSchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ error: parse.error.flatten() });

    const { name, category, quantity, notes, preferred_store_id } = parse.data;

    // Verify list ownership
    const { data: list } = await supabaseAdmin
      .from('lists')
      .select('id')
      .eq('id', listId)
      .eq('owner_id', userId)
      .single();

    if (!list) return reply.status(404).send({ error: 'List not found' });

    // Infer category if not provided
    const resolvedCategory = category ?? inferCategory(name);

    const { data, error } = await supabaseAdmin
      .from('items')
      .insert({
        list_id: listId,
        name,
        category: resolvedCategory,
        status: 'active',
        quantity,
        notes,
        preferred_store_id,
        added_by: userId,
      })
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.status(201).send({ item: data });
  });

  /**
   * PATCH /items/:id
   * Update item status, snooze time, name, etc.
   */
  app.patch('/:id', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { id } = request.params as { id: string };

    const parse = updateItemSchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ error: parse.error.flatten() });

    const updates: Record<string, unknown> = {
      ...parse.data,
      updated_at: new Date().toISOString(),
    };

    // When marking as bought, record the timestamp
    if (parse.data.status === 'bought') {
      updates.bought_at = new Date().toISOString();
    }

    // Verify the user owns the list that contains this item
    const { data: item } = await supabaseAdmin
      .from('items')
      .select('list_id')
      .eq('id', id)
      .single();

    if (!item) return reply.status(404).send({ error: 'Item not found' });

    const { data: list } = await supabaseAdmin
      .from('lists')
      .select('id')
      .eq('id', item.list_id)
      .eq('owner_id', userId)
      .single();

    if (!list) return reply.status(403).send({ error: 'Forbidden' });

    const { data, error } = await supabaseAdmin
      .from('items')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.send({ item: data });
  });

  /**
   * DELETE /items/:id  (soft delete → archived)
   */
  app.delete('/:id', { preHandler: [verifyAuth] }, async (request, reply) => {
    const { id: userId } = request.user;
    const { id } = request.params as { id: string };

    const { data: item } = await supabaseAdmin
      .from('items')
      .select('list_id')
      .eq('id', id)
      .single();

    if (!item) return reply.status(404).send({ error: 'Item not found' });

    const { data: list } = await supabaseAdmin
      .from('lists')
      .select('id')
      .eq('id', item.list_id)
      .eq('owner_id', userId)
      .single();

    if (!list) return reply.status(403).send({ error: 'Forbidden' });

    const { error } = await supabaseAdmin
      .from('items')
      .update({ status: 'archived', updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) return reply.status(500).send({ error: error.message });
    return reply.status(204).send();
  });
}
