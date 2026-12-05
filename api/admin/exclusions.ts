import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  addExclusionsSchema,
  deleteExclusionSchema,
  parseParticipantNames,
} from '../../lib/validation.js';
import {
  enforceSameOriginCors,
  getRequestBody,
  handleApiError,
  requireAdmin,
} from '../_lib/http.js';
import { getSupabaseAdmin, invalidateDrawIfActive } from '../_lib/supabase.js';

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
      const payload = addExclusionsSchema.parse(getRequestBody(req));
      const rows: Array<{ giver_id: string; receiver_id: string }> = [];

      if (payload.mode === 'pair') {
        rows.push({ giver_id: payload.giverId, receiver_id: payload.receiverId });
        if (payload.bidirectional) {
          rows.push({ giver_id: payload.receiverId, receiver_id: payload.giverId });
        }
      } else {
        // Grupo: resolver IDs directamente o a partir de nombres
        let ids: string[] = [];

        if (payload.participantIds && payload.participantIds.length >= 2) {
          ids = Array.from(new Set(payload.participantIds));
        } else if (payload.names !== undefined) {
          const parsedNames = parseParticipantNames(payload.names);
          const { data: allParticipants, error: fetchError } = await supabase
            .from('participants')
            .select('id, name');

          if (fetchError) {
            throw new Error(`Error al buscar participantes: ${fetchError.message}`);
          }

          const idByLowerName = new Map(
            (allParticipants ?? []).map((p) => [p.name.trim().toLocaleLowerCase('es'), p.id]),
          );

          const missing: string[] = [];
          for (const name of parsedNames) {
            const id = idByLowerName.get(name.toLocaleLowerCase('es'));
            if (!id) {
              missing.push(name);
            } else {
              ids.push(id);
            }
          }

          if (missing.length > 0) {
            res.status(400).json({
              error: `No se encontraron estos participantes: ${missing.join(', ')}.`,
            });
            return;
          }
          ids = Array.from(new Set(ids));
        }

        if (ids.length < 2) {
          res.status(400).json({
            error: 'Un grupo de exclusión necesita al menos 2 participantes distintos.',
          });
          return;
        }

        for (let i = 0; i < ids.length; i += 1) {
          for (let j = i + 1; j < ids.length; j += 1) {
            const a = ids[i]!;
            const b = ids[j]!;
            rows.push({ giver_id: a, receiver_id: b });
            rows.push({ giver_id: b, receiver_id: a });
          }
        }
      }

      const { error: upsertError } = await supabase
        .from('exclusions')
        .upsert(rows, { onConflict: 'giver_id,receiver_id', ignoreDuplicates: true });

      if (upsertError) {
        throw new Error(`Error al guardar exclusiones: ${upsertError.message}`);
      }

      const drawInvalidated = await invalidateDrawIfActive(supabase);
      res.status(200).json({
        ok: true,
        count: rows.length,
        drawInvalidated,
      });
      return;
    }

    // DELETE
    const body = getRequestBody(req) as Record<string, unknown> | null;
    const rawPayload = {
      giverId: typeof req.query.giverId === 'string' ? req.query.giverId : body?.giverId,
      receiverId: typeof req.query.receiverId === 'string' ? req.query.receiverId : body?.receiverId,
      bidirectional:
        req.query.bidirectional !== undefined
          ? req.query.bidirectional === 'true'
          : body?.bidirectional,
    };

    const { giverId, receiverId, bidirectional } = deleteExclusionSchema.parse(rawPayload);

    const { error: delError1 } = await supabase
      .from('exclusions')
      .delete()
      .eq('giver_id', giverId)
      .eq('receiver_id', receiverId);

    if (delError1) {
      throw new Error(`Error al eliminar exclusión: ${delError1.message}`);
    }

    if (bidirectional) {
      const { error: delError2 } = await supabase
        .from('exclusions')
        .delete()
        .eq('giver_id', receiverId)
        .eq('receiver_id', giverId);

      if (delError2) {
        throw new Error(`Error al eliminar exclusión inversa: ${delError2.message}`);
      }
    }

    const drawInvalidated = await invalidateDrawIfActive(supabase);
    res.status(200).json({ ok: true, drawInvalidated });
  } catch (err) {
    handleApiError(res, err);
  }
}
