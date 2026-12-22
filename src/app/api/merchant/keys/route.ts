import { getSessionUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, ok, readJson } from '@/lib/http';
import { randomKey, randomToken } from '@/lib/password';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  const body = await readJson(req);
  const target = String(body.target ?? 'all');
  if (!['api_key', 'listener_token', 'webhook_secret', 'all'].includes(target)) {
    return fail('target harus api_key, listener_token, webhook_secret, atau all.', 422);
  }

  const sets: string[] = [];
  const params: unknown[] = [];
  let api_key = user.api_key;
  let listener_token = user.listener_token;
  let webhook_secret = user.webhook_secret;

  if (target === 'api_key' || target === 'all') {
    api_key = randomKey('xel_', 18);
    sets.push('api_key = ?');
    params.push(api_key);
  }
  if (target === 'listener_token' || target === 'all') {
    listener_token = randomToken();
    sets.push('listener_token = ?');
    params.push(listener_token);
  }
  if (target === 'webhook_secret' || target === 'all') {
    webhook_secret = randomKey('xel_whs_', 20);
    sets.push('webhook_secret = ?');
    params.push(webhook_secret);
  }

  params.push(user.id);
  await db(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);

  return ok({ ok: true, api_key, listener_token, webhook_secret });
}
