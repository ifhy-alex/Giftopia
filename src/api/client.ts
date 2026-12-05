import type { AdminSettings, AdminState, MeResponse } from '../types.ts';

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
    return requestJson<AdminState>('/api/admin/state', {
      method: 'GET',
    });
  },

  addParticipants(names: string) {
    return requestJson<{
      ok: boolean;
      added: Array<{ id: string; name: string; link: string }>;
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

  updateSettings(budgetMin: number, budgetMax: number, currency = 'CRC') {
    return requestJson<{ ok: boolean; settings: AdminSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ budgetMin, budgetMax, currency }),
    });
  },

  runDraw() {
    return requestJson<{ ok: boolean; drawnAt: string; participantCount: number }>(
      '/api/admin/draw',
      {
        method: 'POST',
      },
    );
  },

  getMe(token: string) {
    return requestJson<MeResponse>(`/api/me?token=${encodeURIComponent(token)}`, {
      method: 'GET',
    });
  },

  updateWish(token: string, wish: string) {
    return requestJson<{ ok: boolean; wish: string }>('/api/me/wish', {
      method: 'PUT',
      body: JSON.stringify({ token, wish }),
    });
  },
};
