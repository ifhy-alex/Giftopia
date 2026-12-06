import type {
  AdminSettings,
  AdminState,
  ClaimResponse,
  MeResponse,
  RecoverResponse,
  TreeResponse,
} from '../types';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;

  if (!response.ok) {
    throw new ApiError(
      data.error ?? 'No se pudo completar la solicitud. Intenta de nuevo.',
      response.status,
    );
  }

  return data;
}

export const api = {
  getTree() {
    return requestJson<TreeResponse>('/api/tree', { method: 'GET' });
  },

  claim(participantId: string) {
    return requestJson<ClaimResponse>('/api/claim', {
      method: 'POST',
      body: JSON.stringify({ participantId }),
    });
  },

  recover(participantId: string, code: string) {
    return requestJson<RecoverResponse>('/api/recover', {
      method: 'POST',
      body: JSON.stringify({ participantId, code }),
    });
  },

  getMe() {
    return requestJson<MeResponse>('/api/me', { method: 'GET' });
  },

  markEnvelopeOpened() {
    return requestJson<{ ok: boolean; envelopeOpened: boolean }>('/api/me', {
      method: 'POST',
    });
  },

  logoutMe() {
    return requestJson<{ ok: boolean }>('/api/me', { method: 'DELETE' });
  },

  updateMyWish(wish: string) {
    return requestJson<{ ok: boolean; wish: string; wishUpdatedAt: string }>('/api/me/wish', {
      method: 'PUT',
      body: JSON.stringify({ wish }),
    });
  },

  uploadWishImage(dataUrl: string) {
    return requestJson<{
      ok: boolean;
      fileName: string;
      url: string;
      wishUpdatedAt: string;
    }>('/api/me/wish', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
  },

  deleteWishImage(fileName: string) {
    return requestJson<{ ok: boolean; wishUpdatedAt: string }>('/api/me/wish', {
      method: 'DELETE',
      body: JSON.stringify({ fileName }),
    });
  },

  login(password: string) {
    return requestJson<{ ok: boolean }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  logout() {
    return requestJson<{ ok: boolean }>('/api/admin/login', {
      method: 'DELETE',
    });
  },

  getAdminState() {
    return requestJson<AdminState>('/api/admin/state', { method: 'GET' });
  },

  addParticipants(names: string) {
    return requestJson<{
      ok: boolean;
      added: Array<{ id: string; name: string }>;
      skipped: string[];
      drawInvalidated: boolean;
    }>('/api/admin/participants', {
      method: 'POST',
      body: JSON.stringify({ names }),
    });
  },

  deleteParticipant(id: string) {
    return requestJson<{ ok: boolean; drawInvalidated: boolean }>('/api/admin/participants', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
  },

  addRelationship(
    parentId: string,
    childId: string,
    kind: 'parent' | 'step',
    sortOrder = 0,
  ) {
    return requestJson<{ ok: boolean }>('/api/admin/relationships', {
      method: 'POST',
      body: JSON.stringify({ parentId, childId, kind, sortOrder }),
    });
  },

  deleteRelationship(parentId: string, childId: string) {
    return requestJson<{ ok: boolean }>('/api/admin/relationships', {
      method: 'DELETE',
      body: JSON.stringify({ parentId, childId }),
    });
  },

  addCouple(aId: string, bId: string) {
    return requestJson<{ ok: boolean }>('/api/admin/couples', {
      method: 'POST',
      body: JSON.stringify({ aId, bId }),
    });
  },

  deleteCouple(aId: string, bId: string) {
    return requestJson<{ ok: boolean }>('/api/admin/couples', {
      method: 'DELETE',
      body: JSON.stringify({ aId, bId }),
    });
  },

  addPairExclusion(giverId: string, receiverId: string, bidirectional: boolean) {
    return requestJson<{ ok: boolean; count: number; drawInvalidated: boolean }>(
      '/api/admin/exclusions',
      {
        method: 'POST',
        body: JSON.stringify({ mode: 'pair', giverId, receiverId, bidirectional }),
      },
    );
  },

  addGroupExclusion(participantIds: string[]) {
    return requestJson<{ ok: boolean; count: number; drawInvalidated: boolean }>(
      '/api/admin/exclusions',
      {
        method: 'POST',
        body: JSON.stringify({ mode: 'group', participantIds }),
      },
    );
  },

  deleteExclusion(giverId: string, receiverId: string, bidirectional: boolean) {
    return requestJson<{ ok: boolean; drawInvalidated: boolean }>('/api/admin/exclusions', {
      method: 'DELETE',
      body: JSON.stringify({ giverId, receiverId, bidirectional }),
    });
  },

  updateSettings(
    budgetMin: number,
    budgetMax: number,
    currency = 'CRC',
    eventDate?: string,
    eventLabel?: string,
  ) {
    return requestJson<{ ok: boolean; settings: AdminSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ budgetMin, budgetMax, currency, eventDate, eventLabel }),
    });
  },

  runDraw() {
    return requestJson<{ ok: boolean; drawnAt: string; participantCount: number }>(
      '/api/admin/draw',
      { method: 'POST' },
    );
  },

  releaseParticipant(participantId: string) {
    return requestJson<{ ok: boolean }>(
      `/api/admin/release/${encodeURIComponent(participantId)}`,
      { method: 'POST' },
    );
  },

  regenerateCode(participantId: string) {
    return requestJson<{
      ok: boolean;
      participantId: string;
      participantName: string;
      recoveryCode: string;
    }>(`/api/admin/regenerate-code/${encodeURIComponent(participantId)}`, {
      method: 'POST',
    });
  },

  resetAll() {
    return requestJson<{ ok: boolean }>('/api/admin/reset', {
      method: 'POST',
    });
  },
};
