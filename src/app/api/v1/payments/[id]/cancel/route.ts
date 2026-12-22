import { getApiUser } from '@/lib/auth';
import { cancelPayment, expirePaymentIfNeeded, getPaymentOwned } from '@/lib/payments';
import { fail, ok, originOf } from '@/lib/http';
import { apiPayment } from '@/lib/models';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getApiUser(req);
  if (!user) return fail('API key tidak valid. Kirim lewat header X-API-Key.', 401);

  const { id } = await ctx.params;
  const payment = await getPaymentOwned(user.id, id);
  if (!payment) return fail('Pembayaran tidak ditemukan.', 404);

  const current = await expirePaymentIfNeeded(payment);
  if (current.status === 'canceled') {
    return ok(apiPayment(current, originOf(req)));
  }
  if (current.status === 'paid') {
    return fail('Pembayaran sudah lunas, tidak bisa dibatalkan.', 409);
  }

  const result = await cancelPayment(user, id);
  if (result.status !== 200) return Response.json(result.body, { status: result.status });

  const fresh = await getPaymentOwned(user.id, id);
  return ok(apiPayment(fresh ?? current, originOf(req)));
}
