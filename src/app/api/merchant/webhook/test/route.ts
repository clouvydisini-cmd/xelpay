import { getSessionUser } from '@/lib/auth';
import { fail, ok } from '@/lib/http';
import { dispatchTestWebhook } from '@/lib/webhook';

export async function POST() {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  if (!user.webhook_url) {
    return fail('URL webhook belum diatur. Simpan URL webhook terlebih dahulu.', 422);
  }

  const result = await dispatchTestWebhook(user);
  if (!result) return fail('URL webhook belum diatur.', 422);
  if (!result.ok) {
    return ok(
      { ok: false, status_code: result.status_code, error: result.error },
      200
    );
  }
  return ok({ ok: true, status_code: result.status_code });
}
