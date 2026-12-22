import { getSessionUser } from '@/lib/auth';
import { quotaUsed } from '@/lib/account';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http';
import { expireSubscriptions, getAdmin } from '@/lib/billing';
import { expirePayments } from '@/lib/payments';
import { validateQris } from '@/lib/qris';
import {
  iso,
  type ListenerEventRow,
  type PlanRow,
  type SubscriptionRow,
  type UserRow,
} from '@/lib/models';

interface AdminUserRow extends UserRow {
  plan_name: string | null;
  plan_quota: number | null;
  plan_price: number | null;
}

export async function GET() {
  const admin = await getSessionUser();
  if (!admin) return fail('Belum masuk.', 401);
  if (admin.role !== 'admin') return fail('Akses khusus admin.', 403);

  await expireSubscriptions();
  await expirePayments();

  const [userRows, invoiceRows, plans, events, merchantStats, revenueStats] = await Promise.all([
    db<AdminUserRow[]>(
      `SELECT u.*, p.name AS plan_name, p.quota AS plan_quota, p.price AS plan_price
         FROM users u LEFT JOIN plans p ON p.code = u.plan_code
        WHERE u.role = 'merchant' ORDER BY u.id ASC`
    ),
    db<(SubscriptionRow & { email: string; user_name: string })[]>(
      `SELECT s.*, p.name AS plan_name, u.email, u.name AS user_name
         FROM subscriptions s
         LEFT JOIN plans p ON p.code = s.plan_code
         LEFT JOIN users u ON u.id = s.user_id
        ORDER BY s.created_at DESC LIMIT 30`
    ),
    db<PlanRow[]>('SELECT * FROM plans ORDER BY sort_order ASC, price ASC'),
    db<ListenerEventRow[]>(
      'SELECT * FROM listener_events WHERE user_id = ? ORDER BY id DESC LIMIT 20',
      [admin.id]
    ),
    db<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'merchant'"
    ),
    db<{
      paid_revenue: number | string | null;
      paid_invoices: number | null;
      pending_invoices: number | null;
      active_merchants: number | null;
    }[]>(
      `SELECT
        (SELECT COALESCE(SUM(amount), 0) FROM subscriptions WHERE status = 'paid') AS paid_revenue,
        (SELECT COUNT(*) FROM subscriptions WHERE status = 'paid') AS paid_invoices,
        (SELECT COUNT(*) FROM subscriptions WHERE status = 'pending') AS pending_invoices,
        (SELECT COUNT(*) FROM users WHERE role = 'merchant' AND status = 'active' AND plan_expires_at > ?) AS active_merchants`,
      [new Date()]
    ),
  ]);

  const now = Date.now();
  const users = [];
  for (const u of userRows) {
    const used = await quotaUsed(u.id, u.plan_started_at ? new Date(u.plan_started_at) : null);
    let state: string;
    if (u.status === 'suspended') state = 'suspended';
    else if (!u.plan_code || u.status === 'inactive' || !u.plan_expires_at) state = 'inactive';
    else if (new Date(u.plan_expires_at).getTime() <= now) state = 'expired';
    else state = 'active';

    users.push({
      id: u.id,
      email: u.email,
      name: u.name,
      status: u.status,
      plan_code: u.plan_code,
      plan_name: u.plan_name ?? null,
      plan_started_at: iso(u.plan_started_at),
      plan_expires_at: iso(u.plan_expires_at),
      quota_used: used,
      quota_limit: u.plan_quota === null ? 0 : Number(u.plan_quota),
      effective_state: state,
      created_at: iso(u.created_at),
    });
  }

  const adminFresh = await getAdmin();
  const revenue = revenueStats[0];

  return ok({
    stats: {
      merchants: Number(merchantStats[0]?.total ?? 0),
      active_merchants: Number(revenue?.active_merchants ?? 0),
      paid_revenue: Number(revenue?.paid_revenue ?? 0),
      paid_invoices: Number(revenue?.paid_invoices ?? 0),
      pending_invoices: Number(revenue?.pending_invoices ?? 0),
    },
    users,
    invoices: invoiceRows.map((s) => ({
      id: s.id,
      user_id: s.user_id,
      user_name: s.user_name,
      email: s.email,
      plan_code: s.plan_code,
      plan_name: s.plan_name ?? null,
      amount: Number(s.amount),
      status: s.status,
      confirmed_by: s.confirmed_by,
      created_at: iso(s.created_at),
      expires_at: iso(s.expires_at),
      paid_at: iso(s.paid_at),
    })),
    plans: plans.map((p) => ({
      code: p.code,
      name: p.name,
      price: Number(p.price),
      quota: Number(p.quota),
      duration_days: Number(p.duration_days),
      description: p.description,
      is_active: Boolean(Number(p.is_active)),
      sort_order: Number(p.sort_order),
    })),
    admin: {
      qris_static: adminFresh?.qris_static || '',
      qris_info: adminFresh?.qris_static ? validateQris(adminFresh.qris_static) : null,
      listener_token: adminFresh?.listener_token || '',
      api_key: adminFresh?.api_key || '',
    },
    listener_events: events.map((e) => ({
      id: e.id,
      raw_text: e.raw_text,
      title: e.title,
      package_name: e.package_name,
      amount: e.amount === null ? null : Number(e.amount),
      matched_type: e.matched_type,
      matched_id: e.matched_id,
      created_at: iso(e.created_at),
    })),
  });
}
