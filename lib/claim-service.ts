import type { SupabaseClient } from '@supabase/supabase-js';
import {
  generateRecoveryCode,
  generateSessionToken,
  normalizeRecoveryCode,
  safeEqualHex,
  sha256Hex,
} from './crypto-tokens.js';
import { loadExtendedWishText, saveExtendedWishText } from './wish-storage.js';

export const RECOVERY_WINDOW_MS = 15 * 60 * 1000; // 15 minutos
export const MAX_RECOVERY_ATTEMPTS = 5;
const MAX_SESSIONS_PER_CLAIM = 15;

export class ClaimServiceError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ClaimServiceError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface StoredParticipant {
  id: string;
  name: string;
  wish: string;
  wishUpdatedAt: string | null;
}

export interface StoredClaim {
  participantId: string;
  tokenHash: string;
  recoveryHash: string;
  sessionHashes: string[];
  claimedAt: string;
}

export interface StoredSettings {
  budgetMin: number;
  budgetMax: number;
  currency: string;
  drawnAt: string | null;
}

export interface MePayload {
  id: string;
  name: string;
  wish: string;
  wishUpdatedAt: string | null;
  budgetMin: number;
  budgetMax: number;
  currency: string;
  drawn: boolean;
  drawnAt: string | null;
  recipient: {
    name: string;
    wish: string | null;
    wishUpdatedAt: string | null;
  } | null;
}

export interface ClaimStore {
  getParticipantById(id: string): Promise<StoredParticipant | null>;
  insertClaimAtomic(claim: {
    participantId: string;
    tokenHash: string;
    recoveryHash: string;
    claimedAt: string;
  }): Promise<'inserted' | 'conflict'>;
  getClaimByParticipantId(participantId: string): Promise<StoredClaim | null>;
  findClaimByTokenHash(tokenHash: string): Promise<StoredClaim | null>;
  appendSessionHash(participantId: string, tokenHash: string, maxSessions: number): Promise<void>;
  updateRecoveryHash(participantId: string, recoveryHash: string): Promise<boolean>;
  deleteClaim(participantId: string): Promise<boolean>;
  countRecentRecoveryAttempts(
    participantId: string,
    sinceIso: string,
  ): Promise<{ count: number; oldestAttemptIso: string | null }>;
  recordRecoveryAttempt(participantId: string, attemptedAtIso: string): Promise<void>;
  clearRecoveryAttempts(participantId: string): Promise<void>;
  getSettings(): Promise<StoredSettings>;
  getAssignedReceiverId(giverId: string): Promise<string | null>;
  updateParticipantWish(
    participantId: string,
    wish: string,
    updatedAtIso: string,
  ): Promise<{ wish: string; wishUpdatedAt: string }>;
}

export function createClaimService(store: ClaimStore) {
  return {
    async claim(
      participantId: string,
      now: Date = new Date(),
    ): Promise<{
      participantId: string;
      participantName: string;
      sessionToken: string;
      recoveryCode: string;
    }> {
      const participant = await store.getParticipantById(participantId);
      if (!participant) {
        throw new ClaimServiceError(404, 'Participante no encontrado.');
      }

      const sessionToken = generateSessionToken();
      const recoveryCode = generateRecoveryCode();
      const tokenHash = sha256Hex(sessionToken);
      const recoveryHash = sha256Hex(recoveryCode);

      const outcome = await store.insertClaimAtomic({
        participantId,
        tokenHash,
        recoveryHash,
        claimedAt: now.toISOString(),
      });

      if (outcome === 'conflict') {
        throw new ClaimServiceError(
          409,
          `${participant.name} ya fue seleccionado por otra persona. Si eres tú, usa tu código de recuperación.`,
        );
      }

      return {
        participantId: participant.id,
        participantName: participant.name,
        sessionToken,
        recoveryCode,
      };
    },

    async recover(
      participantId: string,
      rawCode: string,
      now: Date = new Date(),
    ): Promise<{
      participantId: string;
      participantName: string;
      sessionToken: string;
    }> {
      const participant = await store.getParticipantById(participantId);
      if (!participant) {
        throw new ClaimServiceError(404, 'Participante no encontrado.');
      }

      const sinceIso = new Date(now.getTime() - RECOVERY_WINDOW_MS).toISOString();
      const recent = await store.countRecentRecoveryAttempts(participantId, sinceIso);

      if (recent.count >= MAX_RECOVERY_ATTEMPTS) {
        const oldestMs = recent.oldestAttemptIso
          ? new Date(recent.oldestAttemptIso).getTime()
          : now.getTime();
        const unlockMs = oldestMs + RECOVERY_WINDOW_MS;
        const retryAfterSeconds = Math.max(1, Math.ceil((unlockMs - now.getTime()) / 1000));
        throw new ClaimServiceError(
          429,
          `Demasiados intentos para ${participant.name}. Intenta de nuevo en ${Math.ceil(retryAfterSeconds / 60)} min.`,
          retryAfterSeconds,
        );
      }

      const claim = await store.getClaimByParticipantId(participantId);
      const normalized = normalizeRecoveryCode(rawCode);
      const candidateHash = sha256Hex(normalized);

      if (!claim || !safeEqualHex(candidateHash, claim.recoveryHash)) {
        await store.recordRecoveryAttempt(participantId, now.toISOString());
        throw new ClaimServiceError(401, 'Código de recuperación incorrecto.');
      }

      const sessionToken = generateSessionToken();
      const newTokenHash = sha256Hex(sessionToken);
      await store.appendSessionHash(participantId, newTokenHash, MAX_SESSIONS_PER_CLAIM);
      await store.clearRecoveryAttempts(participantId);

      return {
        participantId: participant.id,
        participantName: participant.name,
        sessionToken,
      };
    },

    /**
     * Obtiene el perfil privado identificando a la persona ÚNICAMENTE por la cookie de sesión.
     */
    async getMe(rawSessionToken: string | null | undefined): Promise<MePayload> {
      if (!rawSessionToken || rawSessionToken.trim().length < 16) {
        throw new ClaimServiceError(401, 'No tienes una identidad activa en este navegador.');
      }

      const tokenHash = sha256Hex(rawSessionToken.trim());
      const claim = await store.findClaimByTokenHash(tokenHash);
      if (!claim) {
        throw new ClaimServiceError(
          401,
          'Tu sesión expiró o tu nombre fue liberado por el organizador.',
        );
      }

      const [participant, settings] = await Promise.all([
        store.getParticipantById(claim.participantId),
        store.getSettings(),
      ]);

      if (!participant) {
        throw new ClaimServiceError(401, 'Participante no encontrado.');
      }

      let recipient: MePayload['recipient'] = null;

      if (settings.drawnAt) {
        const receiverId = await store.getAssignedReceiverId(participant.id);
        if (receiverId) {
          const receiver = await store.getParticipantById(receiverId);
          if (receiver) {
            const trimmed = receiver.wish.trim();
            recipient = {
              name: receiver.name,
              wish: trimmed.length > 0 ? trimmed : null,
              wishUpdatedAt: receiver.wishUpdatedAt,
            };
          }
        }
      }

      return {
        id: participant.id,
        name: participant.name,
        wish: participant.wish,
        wishUpdatedAt: participant.wishUpdatedAt,
        budgetMin: settings.budgetMin,
        budgetMax: settings.budgetMax,
        currency: settings.currency,
        drawn: Boolean(settings.drawnAt && recipient),
        drawnAt: settings.drawnAt,
        recipient,
      };
    },

    async updateMyWish(
      rawSessionToken: string | null | undefined,
      wish: string,
      now: Date = new Date(),
    ): Promise<{ ok: true; wish: string; wishUpdatedAt: string }> {
      if (!rawSessionToken || rawSessionToken.trim().length < 16) {
        throw new ClaimServiceError(401, 'No tienes una identidad activa en este navegador.');
      }

      const tokenHash = sha256Hex(rawSessionToken.trim());
      const claim = await store.findClaimByTokenHash(tokenHash);
      if (!claim) {
        throw new ClaimServiceError(
          401,
          'Tu sesión expiró o tu nombre fue liberado por el organizador.',
        );
      }

      const updated = await store.updateParticipantWish(
        claim.participantId,
        wish.trim(),
        now.toISOString(),
      );

      return {
        ok: true,
        wish: updated.wish,
        wishUpdatedAt: updated.wishUpdatedAt,
      };
    },

    async release(participantId: string): Promise<void> {
      const participant = await store.getParticipantById(participantId);
      if (!participant) {
        throw new ClaimServiceError(404, 'Participante no encontrado.');
      }
      await store.deleteClaim(participantId);
      await store.clearRecoveryAttempts(participantId);
    },

    async regenerateCode(
      participantId: string,
    ): Promise<{ participantId: string; participantName: string; recoveryCode: string }> {
      const participant = await store.getParticipantById(participantId);
      if (!participant) {
        throw new ClaimServiceError(404, 'Participante no encontrado.');
      }

      const claim = await store.getClaimByParticipantId(participantId);
      if (!claim) {
        throw new ClaimServiceError(
          400,
          `${participant.name} aún no ha sido reclamado, por lo que no requiere código de recuperación.`,
        );
      }

      const recoveryCode = generateRecoveryCode();
      const recoveryHash = sha256Hex(recoveryCode);
      await store.updateRecoveryHash(participantId, recoveryHash);
      await store.clearRecoveryAttempts(participantId);

      return {
        participantId: participant.id,
        participantName: participant.name,
        recoveryCode,
      };
    },
  };
}

/**
 * Adaptador de producción sobre Supabase (service_role).
 */
export function createSupabaseClaimStore(supabase: SupabaseClient): ClaimStore {
  return {
    async getParticipantById(id) {
      const { data, error } = await supabase
        .from('participants')
        .select('id, name, wish, wish_updated_at')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        throw new Error(`Error al consultar participante: ${error.message}`);
      }
      if (!data) return null;

      const fullWish = await loadExtendedWishText(supabase, data.id, data.wish ?? '');

      return {
        id: data.id,
        name: data.name,
        wish: fullWish,
        wishUpdatedAt: data.wish_updated_at ?? null,
      };
    },

    async insertClaimAtomic({ participantId, tokenHash, recoveryHash, claimedAt }) {
      const { error } = await supabase.from('claims').insert({
        participant_id: participantId,
        token_hash: tokenHash,
        recovery_hash: recoveryHash,
        session_hashes: [tokenHash],
        claimed_at: claimedAt,
      });

      if (error) {
        // 23505 = unique_violation en Postgres (clave primaria participant_id ya reclamada)
        if (error.code === '23505') {
          return 'conflict';
        }
        throw new Error(`Error al registrar reclamo: ${error.message}`);
      }
      return 'inserted';
    },

    async getClaimByParticipantId(participantId) {
      const { data, error } = await supabase
        .from('claims')
        .select('participant_id, token_hash, recovery_hash, session_hashes, claimed_at')
        .eq('participant_id', participantId)
        .maybeSingle();

      if (error) {
        throw new Error(`Error al leer reclamo: ${error.message}`);
      }
      if (!data) return null;

      return {
        participantId: data.participant_id,
        tokenHash: data.token_hash,
        recoveryHash: data.recovery_hash,
        sessionHashes: Array.isArray(data.session_hashes) ? data.session_hashes : [data.token_hash],
        claimedAt: data.claimed_at,
      };
    },

    async findClaimByTokenHash(tokenHash) {
      const { data: primaryMatch, error: err1 } = await supabase
        .from('claims')
        .select('participant_id, token_hash, recovery_hash, session_hashes, claimed_at')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (err1) {
        throw new Error(`Error al validar sesión: ${err1.message}`);
      }

      if (primaryMatch) {
        return {
          participantId: primaryMatch.participant_id,
          tokenHash: primaryMatch.token_hash,
          recoveryHash: primaryMatch.recovery_hash,
          sessionHashes: Array.isArray(primaryMatch.session_hashes)
            ? primaryMatch.session_hashes
            : [primaryMatch.token_hash],
          claimedAt: primaryMatch.claimed_at,
        };
      }

      const { data: extraMatch, error: err2 } = await supabase
        .from('claims')
        .select('participant_id, token_hash, recovery_hash, session_hashes, claimed_at')
        .contains('session_hashes', [tokenHash])
        .maybeSingle();

      if (err2) {
        throw new Error(`Error al validar sesión adicional: ${err2.message}`);
      }
      if (!extraMatch) return null;

      return {
        participantId: extraMatch.participant_id,
        tokenHash: extraMatch.token_hash,
        recoveryHash: extraMatch.recovery_hash,
        sessionHashes: Array.isArray(extraMatch.session_hashes) ? extraMatch.session_hashes : [],
        claimedAt: extraMatch.claimed_at,
      };
    },

    async appendSessionHash(participantId, tokenHash, maxSessions) {
      const current = await this.getClaimByParticipantId(participantId);
      if (!current) {
        throw new Error('Reclamo no encontrado.');
      }
      const combined = Array.from(
        new Set([current.tokenHash, ...current.sessionHashes, tokenHash]),
      );
      const trimmed =
        combined.length > maxSessions
          ? [current.tokenHash, ...combined.slice(-(maxSessions - 1))]
          : combined;

      const { error } = await supabase
        .from('claims')
        .update({ session_hashes: trimmed })
        .eq('participant_id', participantId);

      if (error) {
        throw new Error(`Error al guardar nueva sesión: ${error.message}`);
      }
    },

    async updateRecoveryHash(participantId, recoveryHash) {
      const { data, error } = await supabase
        .from('claims')
        .update({ recovery_hash: recoveryHash })
        .eq('participant_id', participantId)
        .select('participant_id')
        .maybeSingle();

      if (error) {
        throw new Error(`Error al regenerar código: ${error.message}`);
      }
      return Boolean(data);
    },

    async deleteClaim(participantId) {
      const { error, count } = await supabase
        .from('claims')
        .delete({ count: 'exact' })
        .eq('participant_id', participantId);

      if (error) {
        throw new Error(`Error al liberar nombre: ${error.message}`);
      }
      return Boolean(count && count > 0);
    },

    async countRecentRecoveryAttempts(participantId, sinceIso) {
      const { data, error } = await supabase
        .from('recovery_attempts')
        .select('attempted_at')
        .eq('participant_id', participantId)
        .gte('attempted_at', sinceIso)
        .order('attempted_at', { ascending: true });

      if (error) {
        throw new Error(`Error al verificar intentos de recuperación: ${error.message}`);
      }

      const rows = data ?? [];
      return {
        count: rows.length,
        oldestAttemptIso: rows[0]?.attempted_at ?? null,
      };
    },

    async recordRecoveryAttempt(participantId, attemptedAtIso) {
      const { error } = await supabase.from('recovery_attempts').insert({
        participant_id: participantId,
        attempted_at: attemptedAtIso,
      });

      if (error) {
        throw new Error(`Error al registrar intento fallido: ${error.message}`);
      }
    },

    async clearRecoveryAttempts(participantId) {
      const { error } = await supabase
        .from('recovery_attempts')
        .delete()
        .eq('participant_id', participantId);

      if (error) {
        throw new Error(`Error al limpiar intentos de recuperación: ${error.message}`);
      }
    },

    async getSettings() {
      const { data, error } = await supabase
        .from('settings')
        .select('budget_min, budget_max, currency, drawn_at')
        .eq('id', 1)
        .maybeSingle();

      if (error) {
        throw new Error(`Error al consultar ajustes: ${error.message}`);
      }

      return {
        budgetMin: data?.budget_min ?? 10000,
        budgetMax: data?.budget_max ?? 15000,
        currency: data?.currency ?? 'CRC',
        drawnAt: data?.drawn_at ?? null,
      };
    },

    async getAssignedReceiverId(giverId) {
      const { data, error } = await supabase
        .from('assignments')
        .select('receiver_id')
        .eq('giver_id', giverId)
        .maybeSingle();

      if (error) {
        throw new Error(`Error al consultar asignación: ${error.message}`);
      }
      return data?.receiver_id ?? null;
    },

    async updateParticipantWish(participantId, wish, updatedAtIso) {
      const dbSafeWish = wish.length > 300 ? wish.slice(0, 300) : wish;
      await saveExtendedWishText(supabase, participantId, wish);

      const { data, error } = await supabase
        .from('participants')
        .update({ wish: dbSafeWish, wish_updated_at: updatedAtIso })
        .eq('id', participantId)
        .select('wish, wish_updated_at')
        .single();

      if (error || !data) {
        throw new Error(`Error al guardar deseo: ${error?.message ?? 'sin datos'}`);
      }

      return {
        wish,
        wishUpdatedAt: data.wish_updated_at ?? updatedAtIso,
      };
    },
  };
}

/**
 * Adaptador en memoria para pruebas deterministas y rápidas con Vitest.
 */
export function createInMemoryClaimStore(initial: {
  participants: StoredParticipant[];
  settings?: StoredSettings;
  assignments?: Array<{ giverId: string; receiverId: string }>;
}): ClaimStore {
  const participants = new Map<string, StoredParticipant>(
    initial.participants.map((p) => [p.id, { ...p }]),
  );
  const claims = new Map<string, StoredClaim>();
  const attempts = new Map<string, string[]>();
  const settings: StoredSettings = initial.settings ?? {
    budgetMin: 10000,
    budgetMax: 15000,
    currency: 'CRC',
    drawnAt: null,
  };
  const assignments = new Map<string, string>(
    (initial.assignments ?? []).map((a) => [a.giverId, a.receiverId]),
  );

  return {
    async getParticipantById(id) {
      const p = participants.get(id);
      return p ? { ...p } : null;
    },

    async insertClaimAtomic({ participantId, tokenHash, recoveryHash, claimedAt }) {
      if (claims.has(participantId)) {
        return 'conflict';
      }
      claims.set(participantId, {
        participantId,
        tokenHash,
        recoveryHash,
        sessionHashes: [tokenHash],
        claimedAt,
      });
      return 'inserted';
    },

    async getClaimByParticipantId(participantId) {
      const c = claims.get(participantId);
      return c ? { ...c, sessionHashes: [...c.sessionHashes] } : null;
    },

    async findClaimByTokenHash(tokenHash) {
      for (const c of claims.values()) {
        if (c.tokenHash === tokenHash || c.sessionHashes.includes(tokenHash)) {
          return { ...c, sessionHashes: [...c.sessionHashes] };
        }
      }
      return null;
    },

    async appendSessionHash(participantId, tokenHash, maxSessions) {
      const c = claims.get(participantId);
      if (!c) throw new Error('Reclamo no encontrado.');
      const combined = Array.from(new Set([c.tokenHash, ...c.sessionHashes, tokenHash]));
      c.sessionHashes =
        combined.length > maxSessions
          ? [c.tokenHash, ...combined.slice(-(maxSessions - 1))]
          : combined;
    },

    async updateRecoveryHash(participantId, recoveryHash) {
      const c = claims.get(participantId);
      if (!c) return false;
      c.recoveryHash = recoveryHash;
      return true;
    },

    async deleteClaim(participantId) {
      return claims.delete(participantId);
    },

    async countRecentRecoveryAttempts(participantId, sinceIso) {
      const sinceMs = new Date(sinceIso).getTime();
      const list = (attempts.get(participantId) ?? [])
        .filter((iso) => new Date(iso).getTime() >= sinceMs)
        .sort();
      return {
        count: list.length,
        oldestAttemptIso: list[0] ?? null,
      };
    },

    async recordRecoveryAttempt(participantId, attemptedAtIso) {
      const list = attempts.get(participantId) ?? [];
      list.push(attemptedAtIso);
      attempts.set(participantId, list);
    },

    async clearRecoveryAttempts(participantId) {
      attempts.delete(participantId);
    },

    async getSettings() {
      return { ...settings };
    },

    async getAssignedReceiverId(giverId) {
      return assignments.get(giverId) ?? null;
    },

    async updateParticipantWish(participantId, wish, updatedAtIso) {
      const p = participants.get(participantId);
      if (!p) throw new Error('Participante no encontrado.');
      p.wish = wish;
      p.wishUpdatedAt = updatedAtIso;
      return { wish: p.wish, wishUpdatedAt: updatedAtIso };
    },
  };
}
