import { db } from '@/lib/db';
import { ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

type Row = {
  version_code: number;
  version_name: string;
  apk_url: string;
  force_update: boolean;
  changelog: string | null;
};

/**
 * Versi APK terbaru dari tabel Supabase `app_version`.
 * Dipakai aplikasi listener untuk cek update saat dibuka.
 */
export async function GET() {
  try {
    const rows = await db<Row[]>(
      `SELECT version_code, version_name, apk_url, force_update, changelog
       FROM app_version
       ORDER BY version_code DESC, id DESC
       LIMIT 1`
    );
    const row = rows[0];
    if (!row) {
      return ok({ update: null });
    }
    return ok({
      update: {
        version_code: Number(row.version_code),
        version_name: row.version_name,
        apk_url: row.apk_url,
        force_update: Boolean(row.force_update),
        changelog: row.changelog || '',
      },
    });
  } catch {
    // Tabel belum ada / DB belum siap: app tidak perlu update.
    return ok({ update: null });
  }
}
