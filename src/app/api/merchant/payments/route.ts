import { getSessionUser } from '@/lib/auth';
import { createPayment } from '@/lib/payments';
import { fail, originOf, readJson } from '@/lib/http';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  const body = await readJson(req);
  const result = await createPayment(user, body, originOf(req));
  return Response.json(result.body, { status: result.status });
}