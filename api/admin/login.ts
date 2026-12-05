import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loginSchema } from '../../lib/validation.ts';
import {
  clearAdminSessionCookie,
  createAdminSessionToken,
  setAdminSessionCookie,
  verifyAdminPassword,
} from '../_lib/auth.ts';
import {
  enforceSameOriginCors,
  getClientIp,
  getRequestBody,
  handleApiError,
} from '../_lib/http.ts';
import { checkLoginRateLimit, resetLoginRateLimit } from '../_lib/rate-limit.ts';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['POST', 'DELETE', 'OPTIONS'])) {
    return;
  }

  try {
    if (req.method === 'DELETE') {
      clearAdminSessionCookie(req, res);
      res.status(200).json({ ok: true });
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
  } catch (err) {
    handleApiError(res, err);
  }
}
