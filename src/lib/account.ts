import { db } from './db';
import { iso, type PlanRow, type UserRow } from './models';

export async function getPlans(activeOnly = true): Promise<PlanRow[]> {
  const rows = await db<PlanRow[]>(
    `SELECT * FROM plans ${activeOnly ? 'WHERE is_active = 1' : ''} ORDER BY sort_order ASC, price ASC`
  );
  return rows.map((p) => ({ ...p, is_active: Number(p.is_active) }));
}

export async function getPlan(code: string): Promise<PlanRow | null> {
  const rows = await db<PlanRow[]>('SELECT * FROM plans WHERE code = ? LIMIT 1', [code]);
  return rows[0] ?? null;
}

export async function quotaUsed(userId: number, startedAt: Date | null): Promise<number> {
  if (!startedAt) return 0;
  const rows = await db<{ n: number }[]>(
    'SELECT COUNT(*) AS n FROM payments WHERE user_id = ? AND created_at >= ?',
    [userId, startedAt]
  );
  return Number(rows[0]?.n ?? 0);
}

export type AccountState = 'active' | 'inactive' | 'expired' | 'suspended';

export interface AccountSummary {
  state: AccountState;
  active: boolean;
  plan: PlanRow | null;
  plan_started_at: string | null;
  plan_expires_at: string | null;
  quota_used: number;
  quota_limit: number;
  remaining: number;
  can_create_payment: boolean;
  message: string;
}

const STATE_MESSAGE: Record<AccountState, string> = {
  active: 'Langganan aktif.',
  inactive: 'Langganan belum aktif. Pilih paket di menu Langganan.',
  expired: 'Langganan sudah berakhir. Perpanjang di menu Langganan.',
  suspended: 'Layanan akun sedang dinonaktifkan admin.',
};

export async function accountSummary(user: UserRow): Promise<AccountSummary> {
  if (user.role === 'admin') {
    return {
      state: 'active',
      active: true,
      plan: null,
      plan_started_at: null,
      plan_expires_at: null,
      quota_used: 0,
      quota_limit: 0,
      remaining: 0,
      can_create_payment: Boolean(user.qris_static),
      message: 'Akun admin.',
    };
  }

  const plan = user.plan_code ? await getPlan(user.plan_code) : null;
  const expires = user.plan_expires_at ? new Date(user.plan_expires_at) : null;

  let state: AccountState;
  if (user.status === 'suspended') state = 'suspended';
  else if (!plan || user.status === 'inactive' || !expires) state = 'inactive';
  else if (expires.getTime() <= Date.now()) state = 'expired';
  else state = 'active';

  const used = await quotaUsed(user.id, user.plan_started_at ? new Date(user.plan_started_at) : null);
  const limit = plan ? Number(plan.quota) : 0;

  return {
    state,
    active: state === 'active',
    plan: plan ? { ...plan, is_active: Number(plan.is_active) } : null,
    plan_started_at: iso(user.plan_started_at),
    plan_expires_at: iso(user.plan_expires_at),
    quota_used: used,
    quota_limit: limit,
    remaining: Math.max(0, limit - used),
    can_create_payment: state === 'active' && used < limit,
    message:
      state === 'active' && used >= limit
        ? `Kuota transaksi habis (${used}/${limit}). Upgrade ke VIP atau tunggu periode berikutnya.`
        : STATE_MESSAGE[state],
  };
}

/** Bentuk akun yang aman dikirim ke browser (tanpa hash password dan kunci rahasia). */
export async function accountPayload(user: UserRow) {
  const summary = await accountSummary(user);
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    payment_provider: user.payment_provider === 'dana' ? 'dana' : 'gopay',
    ...summary,
  };
}
