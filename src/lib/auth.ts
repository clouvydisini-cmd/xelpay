import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { db } from './db';
import { verifyPassword } from './password';
import type { UserRow } from './models';

export const SESSION_COOKIE = 'xelpay_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 hari
const COOKIE = SESSION_COOKIE;
const MAX_AGE = SESSION_MAX_AGE;

function secret(): string {
  return process.env.SESSION_SECRET || 'xelpay-dev-secret-change-me';
}

function sign(value: string): string {
  return crypto.createHmac('sha256', secret()).update(value).digest('hex');
}

export function makeSessionToken(userId: number): string {
  const exp = Date.now() + MAX_AGE * 1000;
  const body = `${userId}.${exp}`;
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string): number | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [idStr, expStr, sig] = parts;
  const body = `${idStr}.${expStr}`;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  if (!(Number(expStr) > Date.now())) return null;
  const id = Number(idStr);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Token berlaku 5 menit untuk membuka web dari app tanpa login ulang. */
export function makeAutoLoginToken(userId: number, ttlSeconds = 300): string {
  const exp = Date.now() + ttlSeconds * 1000;
  const body = `auto.${userId}.${exp}`;
  return `${body}.${sign(body)}`;
}

export function verifyAutoLoginToken(token: string): number | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 4 || parts[0] !== 'auto') return null;
  const [, idStr, expStr, sig] = parts;
  const body = `auto.${idStr}.${expStr}`;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  if (!(Number(expStr) > Date.now())) return null;
  const id = Number(idStr);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function autoLoginUrl(origin: string, userId: number): string {
  return `${origin}/api/auth/auto-login?token=${encodeURIComponent(makeAutoLoginToken(userId))}`;
}

/** Cek email + kata sandi. Beri jeda kecil saat gagal untuk memperlambat tebakan sandi. */
export async function verifyCredentials(email: string, password: string): Promise<UserRow | null> {
  const rows = await db<UserRow[]>('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    await new Promise((r) => setTimeout(r, 350));
    return null;
  }
  return user;
}

/** Cari user dari token listener (header X-Listener-Token atau Authorization: Bearer XEL:...). */
export async function getListenerUser(req: Request): Promise<UserRow | null> {
  const header = req.headers.get('authorization') || '';
  const token = (req.headers.get('x-listener-token') || header.replace(/^Bearer\s+/i, '')).trim();
  if (!token) return null;
  const rows = await db<UserRow[]>('SELECT * FROM users WHERE listener_token = ? LIMIT 1', [token]);
  return rows[0] ?? null;
}

export async function setSessionCookie(userId: number): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, makeSessionToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSessionUser(): Promise<UserRow | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const id = verifySessionToken(token);
  if (!id) return null;
  const rows = await db<UserRow[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
  return rows[0] ?? null;
}

/** Cari user dari API key (header X-API-Key atau Authorization: Bearer xel_...). */
export async function getApiUser(req: Request): Promise<UserRow | null> {
  const header = req.headers.get('authorization') || '';
  const key = req.headers.get('x-api-key') || header.replace(/^Bearer\s+/i, '').trim();
  if (!key) return null;
  const rows = await db<UserRow[]>('SELECT * FROM users WHERE api_key = ? LIMIT 1', [key]);
  return rows[0] ?? null;
}

export function safeEqual(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}
