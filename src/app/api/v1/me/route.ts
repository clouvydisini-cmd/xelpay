import { getApiUser } from '@/lib/auth';
import { accountPayload } from '@/lib/account';
import { fail, ok } from '@/lib/http';

export async function GET(req: Request) {
  const user = await getApiUser(req);
  if (!user) return fail('API key tidak valid. Kirim lewat header X-API-Key.', 401);
  return ok({
    account: await accountPayload(user),
    qris_ready: Boolean(user.qris_static),
  });
}
