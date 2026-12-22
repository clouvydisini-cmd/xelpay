import { getSessionUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http';

const KEY = 'listener_download_url';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  const rows = await db<{ value: string }[]>('SELECT value FROM app_settings WHERE key = ? LIMIT 1', [KEY]);
  return ok({ url: rows[0]?.value || '' });
}
