import { fail, ok, readJson } from '@/lib/http';
import { accountPayload } from '@/lib/account';
import { setSessionCookie, verifyCredentials } from '@/lib/auth';

export async function POST(req: Request) {
  const body = await readJson(req);
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');

  if (!email || !password) {
    return fail('Email dan kata sandi wajib diisi.', 422);
  }

  const user = await verifyCredentials(email, password);
  if (!user) {
    return fail('Email atau kata sandi salah.', 401);
  }

  await setSessionCookie(user.id);
  return ok({
    ok: true,
    user: await accountPayload(user),
    redirect: user.role === 'admin' ? '/admin' : '/dashboard',
  });
}
