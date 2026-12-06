import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ZodError } from 'zod';
import { ClaimServiceError } from '../../lib/claim-service.js';
import { isAdminAuthenticated } from './auth.js';

function normalizeOrigin(origin: string): string {
  return origin.replace(/\/+$/, '').toLowerCase();
}

function getAllowedOrigins(req: VercelRequest): Set<string> {
  const allowed = new Set<string>();
  const host = req.headers.host;
  if (host) {
    allowed.add(`https://${host.toLowerCase()}`);
    if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
      allowed.add(`http://${host.toLowerCase()}`);
    }
  }
  if (process.env.VERCEL_URL) {
    allowed.add(`https://${process.env.VERCEL_URL.toLowerCase()}`);
  }
  if (process.env.APP_URL) {
    allowed.add(normalizeOrigin(process.env.APP_URL));
  }
  return allowed;
}

/**
 * Aplica cabeceras de seguridad y CORS cerrado al propio dominio.
 */
export function enforceSameOriginCors(
  req: VercelRequest,
  res: VercelResponse,
  allowedMethods: readonly string[],
): boolean {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Vary', 'Origin');

  const originHeader = req.headers.origin;
  if (originHeader) {
    const allowed = getAllowedOrigins(req);
    const normalized = normalizeOrigin(originHeader);
    if (!allowed.has(normalized)) {
      res.status(403).json({ error: 'Origen no permitido.' });
      return false;
    }
    res.setHeader('Access-Control-Allow-Origin', originHeader);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', allowedMethods.join(', '));
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }

  if (!req.method || !allowedMethods.includes(req.method)) {
    res.setHeader('Allow', allowedMethods.join(', '));
    res.status(405).json({ error: 'Método no permitido.' });
    return false;
  }

  return true;
}

export async function requireAdmin(
  req: VercelRequest,
  res: VercelResponse,
): Promise<boolean> {
  const ok = await isAdminAuthenticated(req);
  if (!ok) {
    res.status(401).json({ error: 'Sesión de administrador requerida o expirada.' });
    return false;
  }
  return true;
}

export function getRequestBody(req: VercelRequest): unknown {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return req.body ?? {};
}

export function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]!.trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].trim();
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

export function handleApiError(res: VercelResponse, err: unknown): void {
  if (err instanceof ClaimServiceError) {
    if (err.retryAfterSeconds) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
    }
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    res.status(400).json({
      error: firstIssue?.message ?? 'Datos inválidos.',
    });
    return;
  }

  // Nunca loguear tokens ni códigos de recuperación
  const message = err instanceof Error ? err.message : 'Error interno del servidor.';
  console.error('[API Error]', message);
  res.status(500).json({ error: 'Ocurrió un error inesperado en el servidor.' });
}
