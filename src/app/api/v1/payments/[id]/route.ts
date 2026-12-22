import { getApiUser } from '@/lib/auth';
import { expirePaymentIfNeeded, getPaymentOwned } from '@/lib/payments';
import { fail, ok, originOf } from '@/lib/http';
import { apiPayment } from '@/lib/models';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getApiUser(req);
  if (!user) return fail('API key tidak valid. Kirim lewat header X-API-Key.', 401);

  const { id } = await ctx.params;
  const payment = await getPaymentOwned(user.id, id);
  if (!payment) return fail('Pembayaran tidak ditemukan.', 404);

  const fresh = await expirePaymentIfNeeded(payment);
  return ok(apiPayment(fresh, originOf(req)));
}
