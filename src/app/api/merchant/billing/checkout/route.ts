import { getSessionUser } from '@/lib/auth';
import { fail, originOf, readJson } from '@/lib/http';
import { createSubscriptionCheckout } from '@/lib/billing';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);
  if (user.role === 'admin') return fail('Akun admin tidak perlu berlangganan.', 403);

  const body = await readJson(req);
  const result = await createSubscriptionCheckout(user, body.plan_code, originOf(req));
  return Response.json(result.body, { status: result.status });
}
