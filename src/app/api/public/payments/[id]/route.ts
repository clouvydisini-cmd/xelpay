import { fail, ok } from '@/lib/http';
import { db } from '@/lib/db';
import { expirePaymentIfNeeded, getPayment } from '@/lib/payments';
import { validateQris } from '@/lib/qris';
import { publicPayment, type UserRow } from '@/lib/models';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let payment = await getPayment(id);
  if (!payment) return fail('Pembayaran tidak ditemukan.', 404);
  payment = await expirePaymentIfNeeded(payment);

  const owners = await db<UserRow[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [payment.user_id]);
  const owner = owners[0];
  const info = owner?.qris_static ? validateQris(owner.qris_static) : null;

  return ok({
    ...publicPayment(payment),
    merchant_name: info?.info?.merchant_name || 'Merchant QRIS',
    merchant_city: info?.info?.merchant_city || '',
    qr_url: `/pay/${payment.id}/qr.svg`,
  });
}
