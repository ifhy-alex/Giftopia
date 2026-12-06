/**
 * Alfabeto sin caracteres ambiguos (excluye 0, O, 1, I, L).
 * 31 símbolos -> 31^6 = 887 503 681 combinaciones posibles.
 */
export const RECOVERY_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const RECOVERY_CODE_LENGTH = 6;

export function normalizeRecoveryCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '');
}
