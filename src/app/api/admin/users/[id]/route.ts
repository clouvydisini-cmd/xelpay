import type { ResultSetHeader } from 'mysql2';
import { getSessionUser } from '@/lib/auth';
import { accountSummary, getPlan } from '@/lib/account';
import { db } from '@/lib/db';
import { fail, ok, readJson } from '@/lib/http';
import type { UserRow } from '@/lib/models';

/**
 * Admin mengubah layanan seorang merchant.
 * Body (semua opsional, minimal satu):
 *  - plan_code + days?  : aktifkan/ganti paket, periode mulai sekarang
 *  - days               : perpanjang paket yang sedang berjalan
 *  - status             : 'active' | 'suspended'
 *  - reset_period       : true untuk mereset hitungan kuota (periode mulai sekarang)
 */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await getSessionUser();
  if (!admin) return fail('Belum masuk.', 401);
  if (admin.role !== 'admin') return fail('Akses khusus admin.', 403);

  const { id } = await ctx.params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId < 1) return fail('ID pengguna tidak valid.', 422);

  const rows = await db<UserRow[]>("SELECT * FROM users WHERE id = ? AND role = 'merchant' LIMIT 1", [userId]);
  const target = rows[0];
  if (!target) return fail('Pengguna tidak ditemukan.', 404);

  const body = await readJson(req);
  const now = new Date();
  const sets: string[] = [];
  const params: unknown[] = [];

  const statusInput = body.status;
  if (statusInput !== undefined && !['active', 'suspended'].includes(String(statusInput))) {
    return fail("status harus 'active' atau 'suspended'.", 422);
  }

  const daysRaw = body.days;
  let days: number | null = null;
  if (daysRaw !== undefined && daysRaw !== null && daysRaw !== '') {
    const n = Number(daysRaw);
    if (!Number.isInteger(n) || n < 1 || n > 3650) {
      return fail('days harus bilangan bulat 1 sampai 3650.', 422);
    }
    days = n;
  }

  if (body.plan_code !== undefined && body.plan_code !== null && body.plan_code !== '') {
    const plan = await getPlan(String(body.plan_code));
    if (!plan) return fail('Paket tidak ditemukan.', 422);
    const duration = days ?? Number(plan.duration_days);
    sets.push('plan_code = ?', 'plan_started_at = ?', 'plan_expires_at = ?');
    params.push(plan.code, now, new Date(now.getTime() + duration * 86400 * 1000));
    sets.push('status = ?');
    params.push(String(statusInput) === 'suspended' ? 'suspended' : 'active');
  } else if (days !== null) {
    if (!target.plan_code) return fail('Pengguna belum punya paket. Pilih paket dulu.', 422);
    const currentEnd = target.plan_expires_at ? new Date(target.plan_expires_at) : now;
    const base = currentEnd.getTime() > now.getTime() ? currentEnd : now;
    sets.push('plan_expires_at = ?');
    params.push(new Date(base.getTime() + days * 86400 * 1000));
    if (String(statusInput) !== 'suspended') {
      sets.push('status = ?');
      params.push('active');
    }
  } else if (statusInput !== undefined) {
    sets.push('status = ?');
    params.push(String(statusInput));
  }

  if (body.reset_period === true) {
    sets.push('plan_started_at = ?');
    params.push(now);
  }

  if (sets.length === 0) return fail('Tidak ada perubahan yang dikirim.', 422);

  params.push(userId);
  await db<ResultSetHeader>(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);

  const fresh = await db<UserRow[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
  const updated = fresh[0];
  if (!updated) return fail('Pengguna tidak ditemukan.', 404);

  return ok({ ok: true, summary: await accountSummary(updated) });
}
