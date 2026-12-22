import { getSessionUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, ok, readJson } from '@/lib/http';

const KEY = 'listener_download_url';

async function readUrl(): Promise<string> {
  const rows = await db<{ value: string }[]>('SELECT value FROM app_settings WHERE key = ? LIMIT 1', [KEY]);
  return rows[0]?.value || '';
}

export async function GET() {
  const admin = await getSessionUser();
  if (!admin) return fail('Belum masuk.', 401);
  if (admin.role !== 'admin') return fail('Akses khusus admin.', 403);
  const url = await readUrl();
  return ok({ url });
}

export async function PUT(req: Request) {
  const admin = await getSessionUser();
  if (!admin) return fail('Belum masuk.', 401);
  if (admin.role !== 'admin') return fail('Akses khusus admin.', 403);

  const body = await readJson(req);
  const raw = String(body.url ?? body.listener_download_url ?? '').trim();

  if (raw) {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      return fail('URL download tidak valid.', 422);
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return fail('URL download harus http atau https.', 422);
    }
    if (raw.length > 500) return fail('URL download terlalu panjang (maksimal 500 karakter).', 422);
  }

  const now = new Date();
  await db(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
    [KEY, raw, now]
  );

  return ok({ url: raw });
}
