import type { ResultSetHeader } from 'mysql2';
import { db } from './db';
import { accountSummary } from './account';
import { dispatchWebhook } from './webhook';
import { toDynamic } from './qris';
import { randomId } from './password';
import { calcMarkup, pickUniqueCode, MAX_AMOUNT } from './unique';
import { apiPayment, publicPayment, type PaymentRow, type UserRow } from './models';

export interface ActionResult {
  status: number;
  body: Record<string, unknown>;
}

export async function getPayment(id: string): Promise<PaymentRow | null> {
  const rows = await db<PaymentRow[]>('SELECT * FROM payments WHERE id = ? LIMIT 1', [id]);
  return rows[0] ?? null;
}

export async function getPaymentOwned(userId: number, id: string): Promise<PaymentRow | null> {
  const rows = await db<PaymentRow[]>(
    'SELECT * FROM payments WHERE id = ? AND user_id = ? LIMIT 1',
    [id, userId]
  );
  return rows[0] ?? null;
}

async function ownerOf(userId: number): Promise<UserRow | null> {
  const rows = await db<UserRow[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
  return rows[0] ?? null;
}

async function expireOne(payment: PaymentRow): Promise<void> {
  const res = await db<ResultSetHeader>(
    "UPDATE payments SET status = 'expired' WHERE id = ? AND status = 'pending'",
    [payment.id]
  );
  if (res.affectedRows !== 1) return;
  const [updated, owner] = await Promise.all([getPayment(payment.id), ownerOf(payment.user_id)]);
  if (updated && owner) await dispatchWebhook(owner, 'payment.expired', updated);
}

/** Tandai kedaluwarsa bila sudah lewat waktunya (dan kirim webhook). */
export async function expirePaymentIfNeeded(payment: PaymentRow): Promise<PaymentRow> {
  if (payment.status === 'pending' && new Date(payment.expires_at).getTime() <= Date.now()) {
    await expireOne(payment);
    const fresh = await getPayment(payment.id);
    return fresh ?? payment;
  }
  return payment;
}

/** Sapu semua pembayaran pending yang sudah lewat waktu. */
export async function expirePayments(opts: { userId?: number; paymentId?: string } = {}): Promise<void> {
  let sql = "SELECT * FROM payments WHERE status = 'pending' AND expires_at <= ?";
  const params: unknown[] = [new Date()];
  if (opts.userId) {
    sql += ' AND user_id = ?';
    params.push(opts.userId);
  }
  if (opts.paymentId) {
    sql += ' AND id = ?';
    params.push(opts.paymentId);
  }
  const rows = await db<PaymentRow[]>(sql, params);
  for (const p of rows) await expireOne(p);
}

/** Nominal pending milik user yang tidak boleh bentrok dengan kode unik baru. */
export async function pendingPaymentAmounts(user: UserRow): Promise<number[]> {
  const rows = await db<{ amount: number }[]>(
    "SELECT amount FROM payments WHERE user_id = ? AND status = 'pending' AND expires_at > ?",
    [user.id, new Date()]
  );
  const amounts = rows.map((r) => Number(r.amount));
  if (user.role === 'admin') {
    // Listener admin mencocokkan invoice langganan lebih dulu, jadi hindari nominal yang sama.
    const subs = await db<{ amount: number }[]>(
      "SELECT amount FROM subscriptions WHERE status = 'pending' AND expires_at > ?",
      [new Date()]
    );
    for (const s of subs) amounts.push(Number(s.amount));
  }
  return amounts;
}

/** Buat transaksi QRIS dinamis. Dipakai oleh API v1 maupun dashboard. */
export async function createPayment(
  user: UserRow,
  input: Record<string, any>,
  origin: string
): Promise<ActionResult> {
  if (!user.qris_static) {
    return {
      status: 409,
      body: {
        code: 'QRIS_NOT_SET',
        error: 'QRIS statis belum diatur. Simpan QRIS GoPay Anda di menu Pengaturan terlebih dahulu.',
      },
    };
  }

  // Admin memakai API key untuk pembayaran sendiri: tanpa langganan dan tanpa kuota.
  if (user.role !== 'admin') {
    const summary = await accountSummary(user);
    if (summary.state !== 'active') {
      const code =
        summary.state === 'expired'
          ? 'SUBSCRIPTION_EXPIRED'
          : summary.state === 'suspended'
            ? 'ACCOUNT_SUSPENDED'
            : 'SUBSCRIPTION_INACTIVE';
      return { status: 403, body: { code, error: summary.message } };
    }
    if (summary.quota_used >= summary.quota_limit) {
      return {
        status: 403,
        body: {
          code: 'QUOTA_EXCEEDED',
          error: `Kuota transaksi habis (${summary.quota_used}/${summary.quota_limit}). Upgrade ke VIP atau tunggu periode berikutnya.`,
          quota_used: summary.quota_used,
          quota_limit: summary.quota_limit,
        },
      };
    }
  }

  let base = input.amount;
  if (typeof base === 'string' && /^\d+$/.test(base.trim())) base = Number(base.trim());
  if (typeof base !== 'number' || !Number.isInteger(base) || base < 1 || base > MAX_AMOUNT) {
    return {
      status: 422,
      body: { error: 'amount harus bilangan bulat rupiah, minimal 1 dan maksimal 99.999.999.999.' },
    };
  }

  let reference: string | null = null;
  if (input.reference !== undefined && input.reference !== null && input.reference !== '') {
    if (typeof input.reference !== 'string' || input.reference.trim().length > 64) {
      return { status: 422, body: { error: 'reference harus teks, maksimal 64 karakter.' } };
    }
    reference = input.reference.trim();
  }

  let description: string | null = null;
  if (input.description !== undefined && input.description !== null && input.description !== '') {
    if (typeof input.description !== 'string' || input.description.trim().length > 200) {
      return { status: 422, body: { error: 'description harus teks, maksimal 200 karakter.' } };
    }
    description = input.description.trim();
  }

  let expirySeconds = Math.min(1440, Math.max(1, Number(user.expiry_minutes) || 15)) * 60;
  if (input.expires_in !== undefined) {
    const v = Number(input.expires_in);
    if (!Number.isInteger(v) || v < 60 || v > 86400) {
      return { status: 422, body: { error: 'expires_in harus bilangan bulat detik, 60 sampai 86400.' } };
    }
    expirySeconds = v;
  }

  // Markup akun + kode unik 1–200 supaya nominal tiap transaksi pending berbeda.
  const markup = calcMarkup(user, base);
  const gross = base + markup;
  if (gross + 200 > MAX_AMOUNT) {
    return { status: 422, body: { error: 'Nominal terlalu besar setelah markup dan kode unik.' } };
  }
  const uniqueCode = pickUniqueCode(gross, await pendingPaymentAmounts(user));
  if (uniqueCode === null) {
    return {
      status: 409,
      body: {
        code: 'UNIQUE_CODE_FULL',
        error: 'Terlalu banyak transaksi pending (200 kode unik terpakai). Selesaikan atau batalkan transaksi lama.',
      },
    };
  }
  const total = gross + uniqueCode;

  let dynamic: { payload: string; amount: number };
  try {
    dynamic = toDynamic(user.qris_static, total);
  } catch (err) {
    return { status: 422, body: { error: err instanceof Error ? err.message : 'Gagal membuat QRIS dinamis.' } };
  }

  const created = new Date();
  const id = randomId('xel_trx:', 8);
  await db(
    `INSERT INTO payments (id, user_id, reference, description, base_amount, markup_amount, unique_code, amount, qr_string, status, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    [
      id,
      user.id,
      reference,
      description,
      base,
      markup,
      uniqueCode,
      dynamic.amount,
      dynamic.payload,
      created,
      new Date(created.getTime() + expirySeconds * 1000),
    ]
  );

  const payment = await getPayment(id);
  if (!payment) return { status: 500, body: { error: 'Gagal menyimpan pembayaran.' } };
  return { status: 201, body: apiPayment(payment, origin) as unknown as Record<string, unknown> };
}

/** Ubah status menjadi paid lalu kirim webhook. Mengembalikan null bila status tidak berubah. */
async function setPaid(id: string, via: 'manual' | 'listener'): Promise<PaymentRow | null> {
  const res = await db<ResultSetHeader>(
    "UPDATE payments SET status = 'paid', paid_at = ?, paid_via = ? WHERE id = ? AND status IN ('pending', 'expired')",
    [new Date(), via, id]
  );
  const updated = await getPayment(id);
  if (res.affectedRows === 1 && updated) {
    const owner = await ownerOf(updated.user_id);
    if (owner) await dispatchWebhook(owner, 'payment.paid', updated);
  }
  return updated;
}

/** Konfirmasi manual dari dashboard: pending/expired -> paid. */
export async function markPaymentPaid(user: UserRow, id: string): Promise<ActionResult> {
  const payment = await getPaymentOwned(user.id, id);
  if (!payment) return { status: 404, body: { error: 'Pembayaran tidak ditemukan.' } };
  const current = await expirePaymentIfNeeded(payment);

  if (current.status === 'paid') {
    return { status: 200, body: { ok: true, payment: publicPayment(current) } };
  }
  if (current.status === 'canceled') {
    return { status: 409, body: { error: 'Pembayaran sudah dibatalkan. Buat transaksi baru.' } };
  }

  const updated = await setPaid(current.id, 'manual');
  return { status: 200, body: { ok: true, payment: publicPayment(updated ?? current) } };
}

/** Dipakai listener: pembayaran sudah dipastikan pending & belum kedaluwarsa oleh pemanggil. */
export async function markPaymentPaidByListener(id: string): Promise<PaymentRow | null> {
  return setPaid(id, 'listener');
}

export async function cancelPayment(user: UserRow, id: string): Promise<ActionResult> {
  const payment = await getPaymentOwned(user.id, id);
  if (!payment) return { status: 404, body: { error: 'Pembayaran tidak ditemukan.' } };
  const current = await expirePaymentIfNeeded(payment);

  if (current.status === 'canceled') {
    return { status: 200, body: { ok: true, payment: publicPayment(current) } };
  }
  if (current.status === 'paid') {
    return { status: 409, body: { error: 'Pembayaran sudah lunas, tidak bisa dibatalkan.' } };
  }

  const res = await db<ResultSetHeader>(
    "UPDATE payments SET status = 'canceled' WHERE id = ? AND status IN ('pending', 'expired')",
    [current.id]
  );
  const updated = await getPayment(current.id);
  if (res.affectedRows === 1 && updated) {
    const owner = await ownerOf(updated.user_id);
    if (owner) await dispatchWebhook(owner, 'payment.canceled', updated);
  }
  return { status: 200, body: { ok: true, payment: publicPayment(updated ?? current) } };
}
