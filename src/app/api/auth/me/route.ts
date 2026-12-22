import { getSessionUser } from '@/lib/auth';
import { accountPayload } from '@/lib/account';
import { fail, ok } from '@/lib/http';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);
  return ok({ user: await accountPayload(user) });
}
