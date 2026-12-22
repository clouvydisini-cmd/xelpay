import { getSessionUser } from '@/lib/auth';
import { fail } from '@/lib/http';
import { markPaymentPaid } from '@/lib/payments';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);
  const { id } = await ctx.params;
  const result = await markPaymentPaid(user, id);
  return Response.json(result.body, { status: result.status });
}
