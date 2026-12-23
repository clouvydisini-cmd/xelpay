import crypto from 'node:crypto';
import { db } from './db';
import { publicPayment, type PaymentRow, type UserRow } from './models';

export interface WebhookResult {
  ok: boolean;
  status_code: number | null;
  error: string | null;
}

/**
 * Kirim satu webhook ke URL milik merchant lalu catat hasilnya di webhook_logs.
 * Satu percobaan, timeout 8 detik.
 */
export async function sendWebhook(
  user: UserRow,
  event: string,
  data: unknown,
  paymentId: string | null = null
): Promise<WebhookResult | null> {
  const url = user.webhook_url;
  if (!url) return null;

  const body = JSON.stringify({
    event,
    sent_at: new Date().toISOString(),
    data,
  });
  const signature = crypto.createHmac('sha256', user.webhook_secret).update(body).digest('hex');

  let statusCode: number | null = null;
  let ok = false;
  let error: string | null = null;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'user-agent': 'XelPay-Webhook/1.0',
        'x-webhook-event': event,
        'x-webhook-signature': `sha256=${signature}`,
      },
      body,
      signal: AbortSignal.timeout(8000),
    });
    statusCode = res.status;
    ok = res.ok;
    if (!res.ok) error = `HTTP ${res.status}`;
  } catch (err) {
    error = err instanceof Error ? err.message : 'Gagal mengirim webhook.';
  }

  await db(
    `INSERT INTO webhook_logs (user_id, payment_id, event, url, status_code, ok, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [user.id, paymentId, event, url, statusCode, ok ? 1 : 0, error, new Date()]
  );

  return { ok, status_code: statusCode, error };
}

/** Kirim webhook pembayaran (payment.paid, payment.expired, payment.canceled). */
export async function dispatchWebhook(user: UserRow, event: string, payment: PaymentRow): Promise<void> {
  await sendWebhook(user, event, publicPayment(payment), payment.id);
}

/** Kirim webhook percobaan (webhook.test) untuk menguji URL dan secret. */
export async function dispatchTestWebhook(user: UserRow): Promise<WebhookResult | null> {
  return sendWebhook(
    user,
    'webhook.test',
    {
      message: 'Ini webhook percobaan dari XelPay.',
      webhook_url: user.webhook_url,
    },
    null
  );
}
