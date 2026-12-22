import crypto from 'node:crypto';
import { db } from './db';
import { publicPayment, type PaymentRow, type UserRow } from './models';

/** Kirim webhook ke URL milik merchant lalu catat hasilnya. Satu percobaan, timeout 8 detik. */
export async function dispatchWebhook(user: UserRow, event: string, payment: PaymentRow): Promise<void> {
  const url = user.webhook_url;
  if (!url) return;

  const body = JSON.stringify({
    event,
    sent_at: new Date().toISOString(),
    data: publicPayment(payment),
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
    [user.id, payment.id, event, url, statusCode, ok ? 1 : 0, error, new Date()]
  );
}
