import type { ResultSetHeader } from 'mysql2';
import { db } from './db';
import { getPlan } from './account';
import { toDynamic } from './qris';
import { randomId } from './password';
import { pickUniqueCode, MAX_AMOUNT } from './unique';
import { publicSubscription, type PlanRow, type SubscriptionRow, type UserRow } from './models';
import type { ActionResult } from './payments';

const INVOICE_TTL_MS = 30 * 60 * 1000; // invoice langganan berlaku 30 menit

export async function expireSubscriptions(userId?: number): Promise<void> {
  const now = new Date();
  if (userId) {
    await db(
      "UPDATE subscriptions SET status = 'expired' WHERE status = 'pending' AND expires_at <= ? AND user_id = ?",
      [now, userId]
    );
  } else {
    await db("UPDATE subscriptions SET status = 'expired' WHERE status = 'pending' AND expires_at <= ?", [now]);
  }
}

export async function getSubscription(id: string): Promise<SubscriptionRow | null> {
  const rows = await db<SubscriptionRow[]>(
    `SELECT s.*, p.name AS plan_name
       FROM subscriptions s LEFT JOIN plans p ON p.code = s.plan_code
      WHERE s.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function getAdmin(): Promise<UserRow | null> {
  const rows = await db<UserRow[]>("SELECT * FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1");
  return rows[0] ?? null;
}

/** Buat invoice langganan: QRIS dinamis dari QRIS statis milik admin, nominal = harga paket + kode unik 1–200. */
export async function createSubscriptionCheckout(
  user: UserRow,
  planCode: unknown,
  origin: string
): Promise<ActionResult> {
  await expireSubscriptions(user.id);

  if (typeof planCode !== 'string' || !planCode) {
    return { status: 422, body: { error: 'plan_code wajib diisi.' } };
  }
  const plan = await getPlan(planCode);
  if (!plan || !Number(plan.is_active)) {
    return { status: 422, body: { error: 'Paket tidak ditemukan atau tidak aktif.' } };
  }

  const admin = await getAdmin();
  if (!admin || !admin.qris_static) {
    return {
      status: 409,
      body: {
        code: 'ADMIN_QRIS_MISSING',
        error: 'Admin belum mendaftarkan QRIS. Silakan hubungi admin untuk aktivasi manual.',
      },
    };
  }

  // Batalkan invoice pending lama milik user ini supaya nominal tidak ambigu.
  await db("UPDATE subscriptions SET status = 'canceled' WHERE user_id = ? AND status = 'pending'", [user.id]);

  // Kode unik 1–200 berlaku untuk semua invoice pending, supaya admin bisa mencocokkan nominal.
  const base = Number(plan.price);
  if (base + 200 > MAX_AMOUNT) {
    return { status: 422, body: { error: 'Harga paket terlalu besar.' } };
  }
  const pending = await db<{ amount: number }[]>(
    "SELECT amount FROM subscriptions WHERE status = 'pending' AND expires_at > ?",
    [new Date()]
  );
  const uniqueCode = pickUniqueCode(base, pending.map((r) => Number(r.amount)));
  if (uniqueCode === null) {
    return {
      status: 409,
      body: {
        code: 'UNIQUE_CODE_FULL',
        error: 'Terlalu banyak invoice pending. Tunggu beberapa invoice selesai lalu coba lagi.',
      },
    };
  }
  const total = base + uniqueCode;

  let dynamic: { payload: string; amount: number };
  try {
    dynamic = toDynamic(admin.qris_static, total);
  } catch (err) {
    return {
      status: 422,
      body: { error: `QRIS admin tidak valid: ${err instanceof Error ? err.message : 'tidak diketahui'}` },
    };
  }

  const id = randomId('xel_inv:', 8);
  const now = new Date();
  await db(
    `INSERT INTO subscriptions (id, user_id, plan_code, base_amount, unique_code, amount, qr_string, status, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    [id, user.id, plan.code, base, uniqueCode, total, dynamic.payload, now, new Date(now.getTime() + INVOICE_TTL_MS)]
  );

  const sub = await getSubscription(id);
  if (!sub) return { status: 500, body: { error: 'Gagal membuat invoice.' } };
  return {
    status: 201,
    body: {
      ok: true,
      invoice: {
        ...publicSubscription(sub),
        qr_url: `${origin}/invoice/${id}/qr.svg`,
        pay_url: `${origin}/invoice/${id}`,
      },
    },
  };
}

/** Aktifkan paket: periode mulai sekarang, berakhir duration_days kemudian, kuota mulai dari nol. */
export async function activatePlan(userId: number, plan: PlanRow): Promise<void> {
  const now = new Date();
  const end = new Date(now.getTime() + Number(plan.duration_days) * 86400 * 1000);
  await db(
    "UPDATE users SET plan_code = ?, status = 'active', plan_started_at = ?, plan_expires_at = ? WHERE id = ?",
    [plan.code, now, end, userId]
  );
}

export async function confirmSubscription(id: string, via: 'admin' | 'listener'): Promise<ActionResult> {
  const sub = await getSubscription(id);
  if (!sub) return { status: 404, body: { error: 'Invoice tidak ditemukan.' } };
  if (sub.status === 'canceled') {
    return { status: 409, body: { error: 'Invoice sudah dibatalkan.' } };
  }
  if (sub.status === 'paid') {
    return { status: 200, body: { ok: true, invoice: publicSubscription(sub) } };
  }

  const plan = await getPlan(sub.plan_code);
  if (!plan) return { status: 422, body: { error: 'Paket pada invoice tidak ditemukan.' } };

  const res = await db<ResultSetHeader>(
    "UPDATE subscriptions SET status = 'paid', paid_at = ?, confirmed_by = ? WHERE id = ? AND status IN ('pending', 'expired')",
    [new Date(), via, id]
  );
  if (res.affectedRows !== 1) {
    const fresh = await getSubscription(id);
    return { status: 200, body: { ok: true, invoice: fresh ? publicSubscription(fresh) : null } };
  }

  await activatePlan(sub.user_id, plan);
  const fresh = await getSubscription(id);
  return { status: 200, body: { ok: true, invoice: fresh ? publicSubscription(fresh) : null } };
}

export async function cancelSubscription(id: string): Promise<ActionResult> {
  const sub = await getSubscription(id);
  if (!sub) return { status: 404, body: { error: 'Invoice tidak ditemukan.' } };
  if (sub.status === 'paid') {
    return { status: 409, body: { error: 'Invoice sudah dibayar, tidak bisa dibatalkan.' } };
  }
  await db("UPDATE subscriptions SET status = 'canceled' WHERE id = ? AND status IN ('pending', 'expired')", [id]);
  const fresh = await getSubscription(id);
  return { status: 200, body: { ok: true, invoice: fresh ? publicSubscription(fresh) : null } };
}
