import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { makeSessionToken, verifyAutoLoginToken, SESSION_COOKIE, SESSION_MAX_AGE } from '@/lib/auth';
import { originOf } from '@/lib/http';
import type { UserRow } from '@/lib/models';

/** Buka web dari app listener tanpa login ulang. Token berlaku 5 menit. */
export async function GET(req: Request) {
  const origin = originOf(req);
  const token = new URL(req.url).searchParams.get('token') || '';
  const id = verifyAutoLoginToken(token);
  const rows = id ? await db<UserRow[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [id]) : [];
  const user = rows[0];

  if (!user) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const res = NextResponse.redirect(`${origin}${user.role === 'admin' ? '/admin' : '/dashboard'}`);
  res.cookies.set(SESSION_COOKIE, makeSessionToken(user.id), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
