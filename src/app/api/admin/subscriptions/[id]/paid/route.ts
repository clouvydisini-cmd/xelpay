import { getSessionUser } from '@/lib/auth';
import { fail } from '@/lib/http';
import { confirmSubscription } from '@/lib/billing';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await getSessionUser();
  if (!admin) return fail('Belum masuk.', 401);
  if (admin.role !== 'admin') return fail('Akses khusus admin.', 403);

  const { id } = await ctx.params;
  const result = await confirmSubscription(id, 'admin');
  return Response.json(result.body, { status: result.status });
}
