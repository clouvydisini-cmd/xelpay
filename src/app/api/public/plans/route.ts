import { getPlans } from '@/lib/account';
import { ok } from '@/lib/http';

export async function GET() {
  const plans = await getPlans(true);
  return ok({
    plans: plans.map((p) => ({
      code: p.code,
      name: p.name,
      price: Number(p.price),
      quota: Number(p.quota),
      duration_days: Number(p.duration_days),
      description: p.description,
    })),
  });
}
