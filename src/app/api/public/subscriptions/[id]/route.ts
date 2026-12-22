import { fail, ok } from '@/lib/http';
import { expireSubscriptions, getSubscription } from '@/lib/billing';
import { publicSubscription } from '@/lib/models';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  await expireSubscriptions();
  const sub = await getSubscription(id);
  if (!sub) return fail('Invoice tidak ditemukan.', 404);

  return ok({
    invoice: {
      ...publicSubscription(sub),
      qr_url: `/invoice/${sub.id}/qr.svg`,
    },
  });
}
