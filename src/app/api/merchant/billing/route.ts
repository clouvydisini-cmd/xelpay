import { getSessionUser } from '@/lib/auth';
import { accountPayload, getPlans } from '@/lib/account';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http';
import { expireSubscriptions, getAdmin } from '@/lib/billing';
import { publicSubscription, type SubscriptionRow } from '@/lib/models';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  await expireSubscriptions(user.id);
  const [plans, invoices, admin] = await Promise.all([
    getPlans(true),
    db<SubscriptionRow[]>(
      `SELECT s.*, p.name AS plan_name
         FROM subscriptions s LEFT JOIN plans p ON p.code = s.plan_code
        WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 20`,
      [user.id]
    ),
    getAdmin(),
  ]);

  return ok({
    account: await accountPayload(user),
    plans: plans.map((p) => ({
      code: p.code,
      name: p.name,
      price: Number(p.price),
      quota: Number(p.quota),
      duration_days: Number(p.duration_days),
      description: p.description,
    })),
    admin_qris_ready: Boolean(admin?.qris_static),
    invoices: invoices.map((s) => ({
      ...publicSubscription(s),
      pay_url: `/invoice/${s.id}`,
    })),
  });
}
