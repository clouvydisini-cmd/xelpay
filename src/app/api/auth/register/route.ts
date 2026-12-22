import { db } from '@/lib/db';
import { fail, ok, readJson } from '@/lib/http';
import { hashPassword, randomKey, randomToken } from '@/lib/password';
import { accountPayload } from '@/lib/account';
import { setSessionCookie } from '@/lib/auth';
import type { ResultSetHeader } from 'mysql2';
import type { UserRow } from '@/lib/models';

export async function POST(req: Request) {
  const body = await readJson(req);
  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');

  if (name.length < 2 || name.length > 120) {
    return fail('Nama harus 2 sampai 120 karakter.', 422);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) {
    return fail('Format email tidak valid.', 422);
  }
  if (password.length < 6 || password.length > 100) {
    return fail('Kata sandi harus 6 sampai 100 karakter.', 422);
  }

  const existing = await db<UserRow[]>('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing.length > 0) {
    return fail('Email sudah terdaftar. Silakan masuk.', 409);
  }

  const res = await db<ResultSetHeader>(
    `INSERT INTO users (email, password_hash, name, role, status, webhook_secret, api_key, listener_token, expiry_minutes, created_at)
     VALUES (?, ?, ?, 'merchant', 'inactive', ?, ?, ?, 15, ?)`,
    [
      email,
      hashPassword(password),
      name,
      randomKey('xel_whs_', 20),
      randomKey('xel_', 18),
      randomToken(),
      new Date(),
    ]
  );

  const rows = await db<UserRow[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [res.insertId]);
  const user = rows[0];
  if (!user) return fail('Gagal membuat akun.', 500);

  await setSessionCookie(user.id);
  return ok({ ok: true, user: await accountPayload(user) }, 201);
}
