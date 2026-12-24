import { getSessionUser } from '@/lib/auth';
import { accountPayload } from '@/lib/account';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http';
import { expireSubscriptions } from '@/lib/billing';
import { expirePayments } from '@/lib/payments';
import { validateQris } from '@/lib/qris';
import {
  iso,
  publicPayment,
  type ListenerEventRow,
  type PaymentRow,
  type WebhookLogRow,
} from '@/lib/models';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  await expirePayments({ userId: user.id });
  await expireSubscriptions(user.id);

  const payments = await db<PaymentRow[]>(
    'SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
    [user.id]
  );
  const webhookLogs = await db<WebhookLogRow[]>(
    'SELECT * FROM webhook_logs WHERE user_id = ? ORDER BY id DESC LIMIT 20',
    [user.id]
  );
  const listenerEvents = await db<ListenerEventRow[]>(
    'SELECT * FROM listener_events WHERE user_id = ? ORDER BY id DESC LIMIT 20',
    [user.id]
  );
  const statRows = await db<
    { total: number; paid_count: number | null; pending_count: number | null; paid_amount: number | string | null }[]
  >(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid_count,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
            COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS paid_amount
       FROM payments WHERE user_id = ?`,
    [user.id]
  );
  const stat = statRows[0];

  return ok({
    account: await accountPayload(user),
    qris_info: user.qris_static ? validateQris(user.qris_static) : null,
    settings: {
      qris_static: user.qris_static || '',
      payment_provider: user.payment_provider === 'dana' ? 'dana' : 'gopay',
      webhook_url: user.webhook_url || '',
      expiry_minutes: Number(user.expiry_minutes) || 15,
      markup_type: user.markup_type === 'fixed' ? 'fixed' : 'percent',
      markup_value: Number(user.markup_value ?? 0),
      api_key: user.api_key,
      listener_token: user.listener_token,
      webhook_secret: user.webhook_secret,
    },
    stats: {
      total_payments: Number(stat?.total ?? 0),
      paid_payments: Number(stat?.paid_count ?? 0),
      pending_payments: Number(stat?.pending_count ?? 0),
      paid_amount: Number(stat?.paid_amount ?? 0),
    },
    payments: payments.map(publicPayment),
    webhook_logs: webhookLogs.map((w) => ({
      id: w.id,
      payment_id: w.payment_id,
      event: w.event,
      url: w.url,
      status_code: w.status_code,
      ok: Boolean(Number(w.ok)),
      error: w.error,
      created_at: iso(w.created_at),
    })),
    listener_events: listenerEvents.map((e) => ({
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
