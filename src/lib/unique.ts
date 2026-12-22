import crypto from 'node:crypto';
import type { UserRow } from './models';

export const UNIQUE_CODE_MIN = 1;
export const UNIQUE_CODE_MAX = 200;
export const MAX_AMOUNT = 99_999_999_999;

/** Hitung markup akun untuk nominal dasar. Persen dibulatkan ke rupiah terdekat. */
export function calcMarkup(user: Pick<UserRow, 'markup_type' | 'markup_value'>, base: number): number {
  const type = user.markup_type === 'fixed' ? 'fixed' : 'percent';
  const value = Number(user.markup_value) || 0;
  if (value <= 0) return 0;
  const raw = type === 'fixed' ? Math.round(value) : Math.round((base * value) / 100);
  return Math.max(0, raw);
}

/**
 * Pilih kode unik 1–200 yang belum dipakai nominal pending.
 * Mengembalikan null bila semua kode sudah terpakai.
 */
export function pickUniqueCode(gross: number, usedAmounts: Iterable<number>): number | null {
  const used = new Set<number>();
  for (const amount of usedAmounts) used.add(Number(amount));
  const free: number[] = [];
  for (let code = UNIQUE_CODE_MIN; code <= UNIQUE_CODE_MAX; code++) {
    if (!used.has(gross + code)) free.push(code);
  }
  if (free.length === 0) return null;
  return free[crypto.randomInt(free.length)];
}
