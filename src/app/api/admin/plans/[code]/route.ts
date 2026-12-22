import { getSessionUser } from '@/lib/auth';
import { getPlan } from '@/lib/account';
import { db } from '@/lib/db';
import { fail, ok, readJson } from '@/lib/http';

export async function PUT(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const admin = await getSessionUser();
  if (!admin) return fail('Belum masuk.', 401);
  if (admin.role !== 'admin') return fail('Akses khusus admin.', 403);

  const { code } = await ctx.params;
  const plan = await getPlan(code);
  if (!plan) return fail('Paket tidak ditemukan.', 404);

  const body = await readJson(req);
  const sets: string[] = [];
  const params: unknown[] = [];

  if (body.name !== undefined) {
    const name = String(body.name ?? '').trim();
    if (name.length < 2 || name.length > 80) return fail('Nama paket harus 2 sampai 80 karakter.', 422);
    sets.push('name = ?');
    params.push(name);
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isInteger(price) || price < 1 || price > 100_000_000) {
      return fail('Harga harus bilangan bulat rupiah, 1 sampai 100.000.000.', 422);
    }
    sets.push('price = ?');
    params.push(price);
  }
  if (body.quota !== undefined) {
    const quota = Number(body.quota);
    if (!Number.isInteger(quota) || quota < 1 || quota > 1_000_000) {
      return fail('Kuota harus bilangan bulat, 1 sampai 1.000.000 transaksi.', 422);
    }
    sets.push('quota = ?');
    params.push(quota);
  }
  if (body.duration_days !== undefined) {
    const d = Number(body.duration_days);
    if (!Number.isInteger(d) || d < 1 || d > 3650) {
      return fail('Durasi harus bilangan bulat 1 sampai 3650 hari.', 422);
    }
    sets.push('duration_days = ?');
    params.push(d);
  }
  if (body.description !== undefined) {
    const desc = body.description === null ? null : String(body.description).trim() || null;
    if (desc !== null && desc.length > 255) return fail('Deskripsi maksimal 255 karakter.', 422);
    sets.push('description = ?');
    params.push(desc);
  }
  if (body.is_active !== undefined) {
    sets.push('is_active = ?');
    params.push(body.is_active ? 1 : 0);
  }

  if (sets.length === 0) return fail('Tidak ada perubahan yang dikirim.', 422);

  params.push(code);
  await db(`UPDATE plans SET ${sets.join(', ')} WHERE code = ?`, params);

  const fresh = await getPlan(code);
  return ok({
    ok: true,
    plan: fresh
      ? {
          code: fresh.code,
          name: fresh.name,
          price: Number(fresh.price),
          quota: Number(fresh.quota),
          duration_days: Number(fresh.duration_days),
          description: fresh.description,
          is_active: Boolean(Number(fresh.is_active)),
          sort_order: Number(fresh.sort_order),
        }
      : null,
  });
}
