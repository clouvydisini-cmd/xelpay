import { fail, ok, originOf } from '@/lib/http';
import { accountPayload } from '@/lib/account';
import { autoLoginUrl, getListenerUser } from '@/lib/auth';

/** Info akun untuk app listener (auth: token listener XEL:...). */
export async function GET(req: Request) {
  const user = await getListenerUser(req);
  if (!user) {
    return fail('Token listener tidak valid. Kirim lewat header Authorization: Bearer XEL:...', 401);
  }

  return ok({
    ok: true,
    account: await accountPayload(user),
    qris_ready: Boolean(user.qris_static),
    payment_provider: user.payment_provider === 'dana' ? 'dana' : 'gopay',
    web_login_url: autoLoginUrl(originOf(req), user.id),
  });
}
