import type { VercelRequest, VercelResponse } from '@vercel/node';
import { addParticipantsSchema, deleteParticipantSchema } from '../../lib/validation.ts';
import { generateParticipantToken } from '../_lib/auth.ts';
import {
  enforceSameOriginCors,
  getRequestBody,
  handleApiError,
  requireAdmin,
} from '../_lib/http.ts';
import { getSupabaseAdmin, invalidateDrawIfActive } from '../_lib/supabase.ts';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['POST', 'DELETE', 'OPTIONS'])) {
    return;
  }
  if (!(await requireAdmin(req, res))) {
    return;
  }

  try {
    const supabase = getSupabaseAdmin();

    if (req.method === 'POST') {
      const { names } = addParticipantsSchema.parse(getRequestBody(req));

      const { data: existing, error: fetchError } = await supabase
        .from('participants')
        .select('name');

      if (fetchError) {
        throw new Error(`Error al verificar participantes existentes: ${fetchError.message}`);
      }

      const existingSet = new Set(
        (existing ?? []).map((p) => p.name.trim().toLocaleLowerCase('es')),
      );

      const toInsert: string[] = [];
      const skipped: string[] = [];

      for (const name of names) {
        if (existingSet.has(name.toLocaleLowerCase('es'))) {
          skipped.push(name);
        } else {
          toInsert.push(name);
        }
      }

      let drawInvalidated = false;
      const added: Array<{ id: string; name: string; link: string }> = [];

      if (toInsert.length > 0) {
        const rows = toInsert.map((name) => ({
          name,
          token: generateParticipantToken(),
          wish: '',
        }));

        const { data: inserted, error: insertError } = await supabase
          .from('participants')
          .insert(rows)
          .select('id, name, token');

        if (insertError) {
          throw new Error(`Error al agregar participantes: ${insertError.message}`);
        }

        for (const p of inserted ?? []) {
          added.push({ id: p.id, name: p.name, link: `/p/${p.token}` });
        }

        drawInvalidated = await invalidateDrawIfActive(supabase);
      }

      res.status(200).json({
        ok: true,
        added,
        skipped,
        drawInvalidated,
      });
      return;
    }

    // DELETE
    const rawId =
      typeof req.query.id === 'string'
        ? req.query.id
        : (getRequestBody(req) as Record<string, unknown> | null)?.id;

    const { id } = deleteParticipantSchema.parse({ id: rawId });

    const { error: deleteError, count } = await supabase
      .from('participants')
      .delete({ count: 'exact' })
      .eq('id', id);

    if (deleteError) {
      throw new Error(`Error al eliminar participante: ${deleteError.message}`);
    }

    if (!count) {
      res.status(404).json({ error: 'Participante no encontrado.' });
      return;
    }

    const drawInvalidated = await invalidateDrawIfActive(supabase);
    res.status(200).json({ ok: true, drawInvalidated });
  } catch (err) {
    handleApiError(res, err);
  }
}
