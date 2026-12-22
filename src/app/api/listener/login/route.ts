import { fail, ok, originOf, readJson } from '@/lib/http';
import { accountPayload } from '@/lib/account';
import { autoLoginUrl, verifyCredentials } from '@/lib/auth';

/**
 * Login app listener Android memakai akun web XelPay.
 * Bila berhasil, server mengembalikan token listener (XEL:...), info akun, dan tautan
 * untuk membuka dashboard web tanpa login ulang.
 */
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
  if (user.status === 'suspended') {
    return fail('Layanan akun sedang dinonaktifkan admin.', 403);
  }

  return ok({
    ok: true,
    token: user.listener_token,
    account: await accountPayload(user),
    web_login_url: autoLoginUrl(originOf(req), user.id),
  });
}
