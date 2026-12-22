import { getApiUser } from '@/lib/auth';
import { createPayment } from '@/lib/payments';
import { fail, originOf, readJson } from '@/lib/http';

export async function POST(req: Request) {
  const user = await getApiUser(req);
  if (!user) return fail('API key tidak valid. Kirim lewat header X-API-Key.', 401);

  const body = await readJson(req);
  const result = await createPayment(user, body, originOf(req));
  return Response.json(result.body, { status: result.status });
}
