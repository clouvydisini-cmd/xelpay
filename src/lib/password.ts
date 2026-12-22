import crypto from 'node:crypto';

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hash] = parts;
  const expected = Buffer.from(hash, 'hex');
  const calc = crypto.scryptSync(pw, salt, 32);
  return calc.length === expected.length && crypto.timingSafeEqual(calc, expected);
}

export function randomKey(prefix: string, bytes = 18): string {
  return `${prefix}${crypto.randomBytes(bytes).toString('hex')}`;
}

/** Token listener berformat XEL:XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX. */
export function randomToken(bytes = 16): string {
  return `XEL:${crypto.randomBytes(bytes).toString('hex').toUpperCase()}`;
}

/** ID dengan prefix lengkap, misalnya "xel_trx:" + 16 karakter hex. */
export function randomId(prefix: string, bytes = 8): string {
  return `${prefix}${crypto.randomBytes(bytes).toString('hex')}`;
}
