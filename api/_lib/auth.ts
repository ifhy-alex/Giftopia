import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { SignJWT, jwtVerify } from 'jose';

export const ADMIN_COOKIE_NAME = 'cm_admin';
export const PARTICIPANT_COOKIE_NAME = 'cm_participant';

export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 horas
export const PARTICIPANT_SESSION_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 días

function getJwtSecretBytes(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET no está configurado correctamente en el servidor.');
  }
  return new TextEncoder().encode(secret);
}

export function verifyAdminPassword(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    throw new Error('ADMIN_PASSWORD no está configurado en el servidor.');
  }

  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function createAdminSessionToken(): Promise<string> {
  return new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }

  return cookies;
}

export async function isAdminAuthenticated(req: VercelRequest): Promise<boolean> {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[ADMIN_COOKIE_NAME];
  if (!token) return false;

  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ['HS256'],
    });
    return payload.role === 'admin';
  } catch {
    return false;
  }
}

export function getParticipantSessionToken(req: VercelRequest): string | null {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[PARTICIPANT_COOKIE_NAME] ?? null;
}

function isSecureRequest(req: VercelRequest): boolean {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1') {
    return true;
  }
  const proto = req.headers['x-forwarded-proto'];
  return proto === 'https';
}

function buildCookieString(
  req: VercelRequest,
  name: string,
  value: string,
  maxAgeSeconds: number,
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function setAdminSessionCookie(
  req: VercelRequest,
  res: VercelResponse,
  token: string,
): void {
  res.setHeader('Set-Cookie', buildCookieString(req, ADMIN_COOKIE_NAME, token, ADMIN_SESSION_TTL_SECONDS));
}

export function clearAdminSessionCookie(req: VercelRequest, res: VercelResponse): void {
  res.setHeader('Set-Cookie', buildCookieString(req, ADMIN_COOKIE_NAME, '', 0));
}

export function setParticipantSessionCookie(
  req: VercelRequest,
  res: VercelResponse,
  token: string,
): void {
  res.setHeader(
    'Set-Cookie',
    buildCookieString(req, PARTICIPANT_COOKIE_NAME, token, PARTICIPANT_SESSION_TTL_SECONDS),
  );
}

export function clearParticipantSessionCookie(req: VercelRequest, res: VercelResponse): void {
  res.setHeader('Set-Cookie', buildCookieString(req, PARTICIPANT_COOKIE_NAME, '', 0));
}
