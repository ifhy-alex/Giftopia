import crypto from 'node:crypto';
import {
  RECOVERY_ALPHABET,
  RECOVERY_CODE_LENGTH,
  normalizeRecoveryCode,
} from './recovery-code.js';

export { RECOVERY_ALPHABET, RECOVERY_CODE_LENGTH, normalizeRecoveryCode };

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function generateRecoveryCode(): string {
  let code = '';
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i += 1) {
    const idx = crypto.randomInt(0, RECOVERY_ALPHABET.length);
    code += RECOVERY_ALPHABET[idx]!;
  }
  return code;
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function safeEqualHex(aHex: string, bHex: string): boolean {
  if (aHex.length !== bHex.length || aHex.length === 0) {
    return false;
  }
  const bufA = Buffer.from(aHex, 'utf8');
  const bufB = Buffer.from(bHex, 'utf8');
  return crypto.timingSafeEqual(bufA, bufB);
}
