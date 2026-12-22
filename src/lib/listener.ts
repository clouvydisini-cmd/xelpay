import { db } from './db';
import { confirmSubscription, expireSubscriptions } from './billing';
import { expirePayments, markPaymentPaidByListener, type ActionResult } from './payments';
import type { PaymentRow, SubscriptionRow, UserRow } from './models';

export interface ListenerInput {
  amount?: unknown;
  text?: unknown;
  title?: unknown;
  package?: unknown;
  posted_at?: unknown;
}

/** Ambil nominal rupiah dari teks notifikasi, misalnya "Rp75.000" atau "Rp 1.250.000,00". */
export function parseAmountFromText(text: string): number | null {
  const m = String(text || '').match(/(?:Rp|IDR)\.?\s*([\d.,]+)/i);
  if (!m) return null;
  let s = m[1].replace(/[.,]\d{2}$/, ''); // buang bagian desimal ,00 / .00
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); // buang pemisah ribuan
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isInteger(n) && n > 0 && n <= 99_999_999_999 ? n : null;
}

/**
 * Proses notifikasi dari app listener Android.
 * - Token milik admin: cocokkan dengan invoice langganan pending yang nominalnya sama.
 * - Token milik merchant: cocokkan dengan pembayaran pending miliknya yang nominalnya sama (yang paling lama).
 */
export async function handleListenerNotification(
  user: UserRow,
  input: ListenerInput
): Promise<ActionResult> {
  const rawText = String(input.text ?? input.title ?? '').trim();
  if (!rawText) {
    return { status: 422, body: { error: 'text notifikasi wajib diisi.' } };
  }
  const title = input.title !== undefined && input.title !== null ? String(input.title).slice(0, 255) : null;
  const pkg = input.package ? String(input.package).slice(0, 120) : null;

  let amount: number | null = null;
  if (input.amount !== undefined && input.amount !== null && input.amount !== '') {
    const n = Number(input.amount);
    if (!Number.isInteger(n) || n < 1 || n > 99_999_999_999) {
      return { status: 422, body: { error: 'amount harus bilangan bulat rupiah yang valid.' } };
    }
    amount = n;
  } else {
    amount = parseAmountFromText(rawText) ?? (title ? parseAmountFromText(title) : null);
  }

  const now = new Date();
  const storedText = rawText.slice(0, 2000);

  // Cegah notifikasi yang sama diproses dua kali (misalnya app mengirim ulang).
  const dup = await db<{ id: number }[]>(
    'SELECT id FROM listener_events WHERE user_id = ? AND raw_text = ? AND amount <=> ? AND created_at >= ? LIMIT 1',
    [user.id, storedText, amount, new Date(now.getTime() - 15_000)]
  );
  if (dup.length > 0) {
    return { status: 200, body: { ok: true, duplicate: true, matched: false } };
  }

  let matchedType: string | null = null;
  let matchedId: string | null = null;

  if (amount !== null) {
    if (user.role === 'admin') {
      await expireSubscriptions();
      const subs = await db<SubscriptionRow[]>(
        "SELECT * FROM subscriptions WHERE status = 'pending' AND amount = ? AND expires_at > ? ORDER BY created_at ASC LIMIT 1",
        [amount, now]
      );
      if (subs[0]) {
        const res = await confirmSubscription(subs[0].id, 'listener');
        if (res.status === 200) {
          matchedType = 'subscription';
          matchedId = subs[0].id;
        }
      }
      // Admin juga bisa memakai API key untuk pembayaran sendiri; cocokkan bila tidak ada invoice.
      if (!matchedType) {
        await expirePayments({ userId: user.id });
        const adminPays = await db<PaymentRow[]>(
          "SELECT * FROM payments WHERE user_id = ? AND status = 'pending' AND amount = ? AND expires_at > ? ORDER BY created_at ASC LIMIT 1",
          [user.id, amount, now]
        );
        if (adminPays[0]) {
          const updated = await markPaymentPaidByListener(adminPays[0].id);
          if (updated && updated.status === 'paid') {
            matchedType = 'payment';
            matchedId = adminPays[0].id;
          }
        }
      }
    } else {
      await expirePayments({ userId: user.id });
      const pays = await db<PaymentRow[]>(
        "SELECT * FROM payments WHERE user_id = ? AND status = 'pending' AND amount = ? AND expires_at > ? ORDER BY created_at ASC LIMIT 1",
        [user.id, amount, now]
      );
      if (pays[0]) {
        const updated = await markPaymentPaidByListener(pays[0].id);
        if (updated && updated.status === 'paid') {
          matchedType = 'payment';
          matchedId = pays[0].id;
        }
      }
    }
  }

  await db(
    `INSERT INTO listener_events (user_id, raw_text, title, package_name, amount, matched_type, matched_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [user.id, storedText, title, pkg, amount, matchedType, matchedId, now]
  );

  return {
    status: 200,
    body: {
      ok: true,
      matched: matchedType !== null,
      matched_type: matchedType,
      matched_id: matchedId,
      amount,
    },
  };
}
