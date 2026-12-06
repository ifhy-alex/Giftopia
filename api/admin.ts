import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClaimService, createSupabaseClaimStore } from '../lib/claim-service.js';
import { ImpossibleDrawError, runSecretSantaDraw } from '../lib/draw.js';
import {
  clearParticipantPrivateState,
  encryptRecoveryCode,
  getEventMetadata,
  listParticipantIdsWithImages,
  saveEventMetadata,
  updateParticipantPrivateState,
} from '../lib/wish-storage.js';
import {
  addExclusionsSchema,
  addParticipantsSchema,
  coupleSchema,
  deleteExclusionSchema,
  deleteParticipantSchema,
  deleteRelationshipSchema,
  loginSchema,
  parseParticipantNames,
  participantIdSchema,
  relationshipSchema,
  updateSettingsSchema,
} from '../lib/validation.js';
import {
  clearAdminSessionCookie,
  createAdminSessionToken,
  setAdminSessionCookie,
  verifyAdminPassword,
} from './_lib/auth.js';
import {
  enforceSameOriginCors,
  getClientIp,
  getRequestBody,
  handleApiError,
  requireAdmin,
} from './_lib/http.js';
import { checkLoginRateLimit, resetLoginRateLimit } from './_lib/rate-limit.js';
import { getSupabaseAdmin, invalidateDrawIfActive } from './_lib/supabase.js';

interface ParsedAdminRoute {
  route: string;
  participantId?: string;
}

function resolveAdminRoute(req: VercelRequest): ParsedAdminRoute {
  const queryRoute = typeof req.query.route === 'string' ? req.query.route : '';
  const queryParticipantId =
    typeof req.query.participantId === 'string' ? req.query.participantId : undefined;

  if (queryRoute) {
    return { route: queryRoute, participantId: queryParticipantId };
  }

  const rawUrl = req.url ?? '';
  const pathname = rawUrl.split('?')[0] ?? '';
  const matchSub = pathname.match(/^\/api\/admin\/(release|regenerate-code)\/([^/]+)\/?$/);
  if (matchSub) {
    return { route: matchSub[1]!, participantId: decodeURIComponent(matchSub[2]!) };
  }

  const matchSimple = pathname.match(/^\/api\/admin\/([^/]+)\/?$/);
  if (matchSimple) {
    return { route: matchSimple[1]! };
  }

  return { route: '' };
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'])) {
    return;
  }

  const { route, participantId: paramParticipantId } = resolveAdminRoute(req);

  try {
    // 1. LOGIN / LOGOUT (público con rate limit por IP)
    if (route === 'login') {
      if (req.method === 'DELETE') {
        clearAdminSessionCookie(req, res);
        res.status(200).json({ ok: true });
        return;
      }
      if (req.method !== 'POST') {
        res.status(405).json({ error: 'Método no permitido.' });
        return;
      }

      const ip = getClientIp(req);
      const rateLimit = checkLoginRateLimit(ip);
      if (!rateLimit.allowed) {
        res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
        res.status(429).json({
          error: `Demasiados intentos fallidos. Intenta de nuevo en ${Math.ceil(rateLimit.retryAfterSeconds / 60)} min.`,
        });
        return;
      }

      const { password } = loginSchema.parse(getRequestBody(req));
      if (!verifyAdminPassword(password)) {
        res.status(401).json({ error: 'Contraseña incorrecta.' });
        return;
      }

      resetLoginRateLimit(ip);
      const token = await createAdminSessionToken();
      setAdminSessionCookie(req, res, token);
      res.status(200).json({ ok: true });
      return;
    }

    // Todas las demás rutas requieren JWT de administrador
    if (!(await requireAdmin(req, res))) {
      return;
    }

    const supabase = getSupabaseAdmin();

    // 2. GET /api/admin/state (NUNCA asignaciones, NUNCA hashes, NUNCA contenido de deseos ni fotos)
    if (route === 'state' && req.method === 'GET') {
      const [
        participantsRes,
        relationshipsRes,
        couplesRes,
        exclusionsRes,
        claimsRes,
        settingsRes,
        eventMeta,
      ] = await Promise.all([
        supabase
          .from('participants')
          .select('id, name, wish, created_at')
          .order('name', { ascending: true }),
        supabase
          .from('relationships')
          .select('parent_id, child_id, kind, sort_order')
          .order('sort_order', { ascending: true }),
        supabase.from('couples').select('a_id, b_id'),
        supabase.from('exclusions').select('giver_id, receiver_id'),
        supabase.from('claims').select('participant_id, claimed_at'),
        supabase
          .from('settings')
          .select('budget_min, budget_max, currency, drawn_at')
          .eq('id', 1)
          .maybeSingle(),
        getEventMetadata(supabase).catch(() => ({
          eventDate: '2026-12-24',
          eventLabel: 'Intercambio de Navidad',
        })),
      ]);

      if (participantsRes.error) throw new Error(participantsRes.error.message);
      if (relationshipsRes.error) throw new Error(relationshipsRes.error.message);
      if (couplesRes.error) throw new Error(couplesRes.error.message);
      if (exclusionsRes.error) throw new Error(exclusionsRes.error.message);
      if (claimsRes.error) throw new Error(claimsRes.error.message);
      if (settingsRes.error) throw new Error(settingsRes.error.message);

      const pRows = participantsRes.data ?? [];
      const idsWithImages = await listParticipantIdsWithImages(
        supabase,
        pRows.map((p) => p.id),
      ).catch(() => new Set<string>());

      const settingsRow = settingsRes.data ?? {
        budget_min: 10000,
        budget_max: 15000,
        currency: 'CRC',
        drawn_at: null,
      };

      res.status(200).json({
        participants: pRows.map((p) => ({
          id: p.id,
          name: p.name,
          hasWish: Boolean((p.wish ?? '').trim().length > 0 || idsWithImages.has(p.id)),
          createdAt: p.created_at,
        })),
        relationships: (relationshipsRes.data ?? []).map((r) => ({
          parentId: r.parent_id,
          childId: r.child_id,
          kind: r.kind as 'parent' | 'step',
          sortOrder: r.sort_order ?? 0,
        })),
        couples: (couplesRes.data ?? []).map((c) => ({
          aId: c.a_id,
          bId: c.b_id,
        })),
        exclusions: (exclusionsRes.data ?? []).map((e) => ({
          giverId: e.giver_id,
          receiverId: e.receiver_id,
        })),
        claims: (claimsRes.data ?? []).map((c) => ({
          participantId: c.participant_id,
          claimedAt: c.claimed_at,
        })),
        settings: {
          budgetMin: settingsRow.budget_min,
          budgetMax: settingsRow.budget_max,
          currency: settingsRow.currency,
          drawnAt: settingsRow.drawn_at,
          eventDate: eventMeta.eventDate,
          eventLabel: eventMeta.eventLabel,
        },
        hasDraw: Boolean(settingsRow.drawn_at),
      });
      return;
    }

    // Helper: verificar si el sorteo único ya fue realizado
    const isDrawLocked = async (): Promise<boolean> => {
      const { data: s } = await supabase
        .from('settings')
        .select('drawn_at')
        .eq('id', 1)
        .maybeSingle();
      return Boolean(s?.drawn_at);
    };

    // 3. POST / DELETE /api/admin/participants
    if (route === 'participants') {
      if (await isDrawLocked()) {
        res.status(409).json({
          error:
            'El sorteo oficial ya se realizó y está bloqueado; no se pueden modificar participantes.',
        });
        return;
      }
      if (req.method === 'POST') {
        const { names } = addParticipantsSchema.parse(getRequestBody(req));

        const { data: existing, error: fetchError } = await supabase
          .from('participants')
          .select('name');
        if (fetchError) throw new Error(fetchError.message);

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
        const added: Array<{ id: string; name: string }> = [];

        if (toInsert.length > 0) {
          const rows = toInsert.map((name) => ({ name, wish: '' }));
          const { data: inserted, error: insertError } = await supabase
            .from('participants')
            .insert(rows)
            .select('id, name');
          if (insertError) throw new Error(insertError.message);

          for (const p of inserted ?? []) {
            added.push({ id: p.id, name: p.name });
          }
          drawInvalidated = await invalidateDrawIfActive(supabase);
        }

        res.status(200).json({ ok: true, added, skipped, drawInvalidated });
        return;
      }

      if (req.method === 'DELETE') {
        const rawId =
          typeof req.query.id === 'string'
            ? req.query.id
            : (getRequestBody(req) as Record<string, unknown> | null)?.id;

        const { id } = deleteParticipantSchema.parse({ id: rawId });
        const { error: deleteError, count } = await supabase
          .from('participants')
          .delete({ count: 'exact' })
          .eq('id', id);

        if (deleteError) throw new Error(deleteError.message);
        if (!count) {
          res.status(404).json({ error: 'Participante no encontrado.' });
          return;
        }

        const drawInvalidated = await invalidateDrawIfActive(supabase);
        res.status(200).json({ ok: true, drawInvalidated });
        return;
      }
    }

    // 4. POST / DELETE /api/admin/relationships
    if (route === 'relationships') {
      if (req.method === 'POST') {
        const { parentId, childId, kind, sortOrder } = relationshipSchema.parse(
          getRequestBody(req),
        );
        const { error } = await supabase.from('relationships').upsert(
          {
            parent_id: parentId,
            child_id: childId,
            kind,
            sort_order: sortOrder,
          },
          { onConflict: 'parent_id,child_id' },
        );
        if (error) throw new Error(error.message);
        res.status(200).json({ ok: true });
        return;
      }

      if (req.method === 'DELETE') {
        const body = getRequestBody(req) as Record<string, unknown> | null;
        const { parentId, childId } = deleteRelationshipSchema.parse({
          parentId: typeof req.query.parentId === 'string' ? req.query.parentId : body?.parentId,
          childId: typeof req.query.childId === 'string' ? req.query.childId : body?.childId,
        });

        const { error } = await supabase
          .from('relationships')
          .delete()
          .eq('parent_id', parentId)
          .eq('child_id', childId);
        if (error) throw new Error(error.message);
        res.status(200).json({ ok: true });
        return;
      }
    }

    // 5. POST / DELETE /api/admin/couples
    if (route === 'couples') {
      if (req.method === 'POST') {
        const { aId, bId } = coupleSchema.parse(getRequestBody(req));

        // Evitar duplicado inverso (bId, aId)
        const { data: existing, error: checkErr } = await supabase
          .from('couples')
          .select('a_id, b_id')
          .or(`and(a_id.eq.${aId},b_id.eq.${bId}),and(a_id.eq.${bId},b_id.eq.${aId})`);
        if (checkErr) throw new Error(checkErr.message);

        if (!existing || existing.length === 0) {
          const { error } = await supabase.from('couples').insert({ a_id: aId, b_id: bId });
          if (error) throw new Error(error.message);
        }

        res.status(200).json({ ok: true });
        return;
      }

      if (req.method === 'DELETE') {
        const body = getRequestBody(req) as Record<string, unknown> | null;
        const { aId, bId } = coupleSchema.parse({
          aId: typeof req.query.aId === 'string' ? req.query.aId : body?.aId,
          bId: typeof req.query.bId === 'string' ? req.query.bId : body?.bId,
        });

        const { error } = await supabase
          .from('couples')
          .delete()
          .or(`and(a_id.eq.${aId},b_id.eq.${bId}),and(a_id.eq.${bId},b_id.eq.${aId})`);
        if (error) throw new Error(error.message);
        res.status(200).json({ ok: true });
        return;
      }
    }

    // 6. POST / DELETE /api/admin/exclusions
    if (route === 'exclusions') {
      if (await isDrawLocked()) {
        res.status(409).json({
          error:
            'El sorteo oficial ya se realizó y está bloqueado; no se pueden modificar exclusiones.',
        });
        return;
      }
      if (req.method === 'POST') {
        const payload = addExclusionsSchema.parse(getRequestBody(req));
        const rows: Array<{ giver_id: string; receiver_id: string }> = [];

        if (payload.mode === 'pair') {
          rows.push({ giver_id: payload.giverId, receiver_id: payload.receiverId });
          if (payload.bidirectional) {
            rows.push({ giver_id: payload.receiverId, receiver_id: payload.giverId });
          }
        } else {
          let ids: string[] = [];
          if (payload.participantIds && payload.participantIds.length >= 2) {
            ids = Array.from(new Set(payload.participantIds));
          } else if (payload.names !== undefined) {
            const parsedNames = parseParticipantNames(payload.names);
            const { data: allParticipants, error: fetchError } = await supabase
              .from('participants')
              .select('id, name');
            if (fetchError) throw new Error(fetchError.message);

            const idByLowerName = new Map(
              (allParticipants ?? []).map((p) => [p.name.trim().toLocaleLowerCase('es'), p.id]),
            );

            const missing: string[] = [];
            for (const name of parsedNames) {
              const id = idByLowerName.get(name.toLocaleLowerCase('es'));
              if (!id) missing.push(name);
              else ids.push(id);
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
        if (upsertError) throw new Error(upsertError.message);

        const drawInvalidated = await invalidateDrawIfActive(supabase);
        res.status(200).json({ ok: true, count: rows.length, drawInvalidated });
        return;
      }

      if (req.method === 'DELETE') {
        const body = getRequestBody(req) as Record<string, unknown> | null;
        const { giverId, receiverId, bidirectional } = deleteExclusionSchema.parse({
          giverId: typeof req.query.giverId === 'string' ? req.query.giverId : body?.giverId,
          receiverId:
            typeof req.query.receiverId === 'string' ? req.query.receiverId : body?.receiverId,
          bidirectional:
            req.query.bidirectional !== undefined
              ? req.query.bidirectional === 'true'
              : body?.bidirectional,
        });

        const { error: delErr1 } = await supabase
          .from('exclusions')
          .delete()
          .eq('giver_id', giverId)
          .eq('receiver_id', receiverId);
        if (delErr1) throw new Error(delErr1.message);

        if (bidirectional) {
          const { error: delErr2 } = await supabase
            .from('exclusions')
            .delete()
            .eq('giver_id', receiverId)
            .eq('receiver_id', giverId);
          if (delErr2) throw new Error(delErr2.message);
        }

        const drawInvalidated = await invalidateDrawIfActive(supabase);
        res.status(200).json({ ok: true, drawInvalidated });
        return;
      }
    }

    // 7. PUT /api/admin/settings
    if (route === 'settings' && req.method === 'PUT') {
      const { budgetMin, budgetMax, currency, eventDate, eventLabel } = updateSettingsSchema.parse(
        getRequestBody(req),
      );
      const { data, error } = await supabase
        .from('settings')
        .upsert(
          { id: 1, budget_min: budgetMin, budget_max: budgetMax, currency },
          { onConflict: 'id' },
        )
        .select('budget_min, budget_max, currency, drawn_at')
        .single();

      if (error || !data) throw new Error(error?.message ?? 'Error al guardar ajustes.');

      let savedEvent = await getEventMetadata(supabase).catch(() => ({
        eventDate: '2026-12-24',
        eventLabel: 'Intercambio de Navidad',
      }));
      if (eventDate || eventLabel !== undefined) {
        savedEvent = await saveEventMetadata(supabase, {
          eventDate: eventDate ?? savedEvent.eventDate,
          eventLabel: eventLabel ?? savedEvent.eventLabel,
        });
      }

      res.status(200).json({
        ok: true,
        settings: {
          budgetMin: data.budget_min,
          budgetMax: data.budget_max,
          currency: data.currency,
          drawnAt: data.drawn_at,
          eventDate: savedEvent.eventDate,
          eventLabel: savedEvent.eventLabel,
        },
      });
      return;
    }

    // 8. POST /api/admin/draw (SOLO SE EJECUTA UNA ÚNICA VEZ)
    if (route === 'draw' && req.method === 'POST') {
      if (await isDrawLocked()) {
        res.status(409).json({
          error: 'El sorteo oficial ya fue realizado. Solo se permite ejecutarlo una única vez.',
        });
        return;
      }
      const [participantsRes, exclusionsRes] = await Promise.all([
        supabase.from('participants').select('id'),
        supabase.from('exclusions').select('giver_id, receiver_id'),
      ]);
      if (participantsRes.error) throw new Error(participantsRes.error.message);
      if (exclusionsRes.error) throw new Error(exclusionsRes.error.message);

      const participantIds = (participantsRes.data ?? []).map((p) => p.id);
      const exclusions = (exclusionsRes.data ?? []).map((e) => ({
        giverId: e.giver_id,
        receiverId: e.receiver_id,
      }));

      const assignments = runSecretSantaDraw(participantIds, exclusions);
      const pairsPayload = assignments.map((a) => ({
        giver_id: a.giverId,
        receiver_id: a.receiverId,
      }));

      let drawnAt: string;
      const { data: rpcData, error: rpcError } = await supabase.rpc('save_draw_assignments', {
        p_pairs: pairsPayload,
      });

      if (rpcError) {
        const { error: delError } = await supabase
          .from('assignments')
          .delete()
          .neq('giver_id', '00000000-0000-0000-0000-000000000000');
        if (delError) throw new Error(delError.message);

        const { error: insError } = await supabase.from('assignments').insert(pairsPayload);
        if (insError) throw new Error(insError.message);

        drawnAt = new Date().toISOString();
        const { error: updError } = await supabase
          .from('settings')
          .update({ drawn_at: drawnAt })
          .eq('id', 1);
        if (updError) throw new Error(updError.message);
      } else {
        drawnAt = typeof rpcData === 'string' ? rpcData : new Date().toISOString();
      }

      res.status(200).json({
        ok: true,
        drawnAt,
        participantCount: assignments.length,
      });
      return;
    }

    // 9. POST /api/admin/release/:participantId
    if (route === 'release' && req.method === 'POST') {
      const body = getRequestBody(req) as Record<string, unknown> | null;
      const pid = participantIdSchema.parse(paramParticipantId ?? body?.participantId);
      const service = createClaimService(createSupabaseClaimStore(supabase));
      await service.release(pid);
      await clearParticipantPrivateState(supabase, pid).catch(() => {});
      res.status(200).json({ ok: true });
      return;
    }

    // 10. POST /api/admin/regenerate-code/:participantId
    if (route === 'regenerate-code' && req.method === 'POST') {
      const body = getRequestBody(req) as Record<string, unknown> | null;
      const pid = participantIdSchema.parse(paramParticipantId ?? body?.participantId);
      const service = createClaimService(createSupabaseClaimStore(supabase));
      const regenerated = await service.regenerateCode(pid);
      await updateParticipantPrivateState(supabase, regenerated.participantId, {
        encryptedCode: encryptRecoveryCode(regenerated.recoveryCode),
      }).catch(() => {});

      res.status(200).json({
        ok: true,
        participantId: regenerated.participantId,
        participantName: regenerated.participantName,
        recoveryCode: regenerated.recoveryCode,
      });
      return;
    }

    // 11. POST /api/admin/reset -> reinicia el sorteo y desbloquea todas las personas reclamadas
    if (route === 'reset' && req.method === 'POST') {
      const { data: allParticipants } = await supabase.from('participants').select('id');

      // 1. Limpiar asignaciones y drawn_at
      await invalidateDrawIfActive(supabase);
      await supabase.from('settings').update({ drawn_at: null }).eq('id', 1);

      // 2. Borrar todos los reclamos (desbloquear nombres) e intentos de recuperación
      const { error: claimsDelErr } = await supabase
        .from('claims')
        .delete()
        .neq('participant_id', '00000000-0000-0000-0000-000000000000');
      if (claimsDelErr) throw new Error(claimsDelErr.message);

      await supabase.from('recovery_attempts').delete().gte('id', 0);

      // 3. Limpiar el estado privado (sobres abiertos y códigos previos) de cada integrante
      await Promise.all(
        (allParticipants ?? []).map((p) =>
          clearParticipantPrivateState(supabase, p.id).catch(() => {}),
        ),
      );

      res.status(200).json({ ok: true });
      return;
    }

    res.status(404).json({ error: 'Ruta de administración no encontrada.' });
  } catch (err) {
    if (err instanceof ImpossibleDrawError) {
      res.status(422).json({ error: err.message });
      return;
    }
    handleApiError(res, err);
  }
}
