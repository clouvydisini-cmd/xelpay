import { getSessionUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, ok, readJson } from '@/lib/http';
import { validateQris } from '@/lib/qris';

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);

  const body = await readJson(req);
  const sets: string[] = [];
  const params: unknown[] = [];

  if (body.qris_static !== undefined) {
    const payload = String(body.qris_static ?? '').trim();
    if (payload) {
      const check = validateQris(payload);
      if (!check.ok) {
        return fail('QRIS statis tidak valid.', 422, { details: check.errors, qris_info: check.info });
      }
    }
    sets.push('qris_static = ?');
    params.push(payload || null);
  }

  if (body.payment_provider !== undefined) {
    const provider = String(body.payment_provider ?? '').trim().toLowerCase();
    if (!['gopay', 'dana'].includes(provider)) {
      return fail("payment_provider harus 'gopay' atau 'dana'.", 422);
    }
    sets.push('payment_provider = ?');
    params.push(provider);
  }

  if (body.webhook_url !== undefined) {
    const url = String(body.webhook_url ?? '').trim();
    if (url) {
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return fail('URL webhook tidak valid.', 422);
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return fail('URL webhook harus http atau https.', 422);
      }
      if (url.length > 255) return fail('URL webhook terlalu panjang (maksimal 255 karakter).', 422);
    }
    sets.push('webhook_url = ?');
    params.push(url || null);
  }

  if (body.expiry_minutes !== undefined) {
    const minutes = Number(body.expiry_minutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      return fail('Masa berlaku harus bilangan bulat 1 sampai 1440 menit.', 422);
    }
    sets.push('expiry_minutes = ?');
    params.push(minutes);
  }

  let nextMarkupType = user.markup_type === 'fixed' ? 'fixed' : 'percent';
  if (body.markup_type !== undefined) {
    if (!['percent', 'fixed'].includes(String(body.markup_type))) {
      return fail("markup_type harus 'percent' atau 'fixed'.", 422);
    }
    nextMarkupType = String(body.markup_type);
    sets.push('markup_type = ?');
    params.push(nextMarkupType);
  }

  if (body.markup_value !== undefined) {
    const value = Number(body.markup_value);
    if (!Number.isFinite(value) || value < 0) {
      return fail('markup_value harus angka 0 atau lebih.', 422);
    }
    if (nextMarkupType === 'percent' && value > 100) {
      return fail('Markup persen maksimal 100.', 422);
    }
    if (nextMarkupType === 'fixed' && (!Number.isInteger(value) || value > 9_999_999_999)) {
      return fail('Markup rupiah harus bilangan bulat 0 sampai 9.999.999.999.', 422);
    }
    sets.push('markup_value = ?');
    params.push(nextMarkupType === 'percent' ? Math.round(value * 100) / 100 : value);
  }

  if (sets.length === 0) return fail('Tidak ada pengaturan yang dikirim.', 422);

  params.push(user.id);
  await db(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);

  // QRIS admin dipakai bersama (getAdmin memilih admin yang punya QRIS),
  // jadi simpan ke semua akun admin agar status konsisten.
  if (user.role === 'admin' && body.qris_static !== undefined) {
    const payload = String(body.qris_static ?? '').trim();
    await db("UPDATE users SET qris_static = ? WHERE role = 'admin'", [payload || null]);
  }

  const rows = await db<
    {
      qris_static: string | null;
      payment_provider: string | null;
      webhook_url: string | null;
      expiry_minutes: number;
      markup_type: string;
      markup_value: number | string;
    }[]
  >(
    'SELECT qris_static, payment_provider, webhook_url, expiry_minutes, markup_type, markup_value FROM users WHERE id = ? LIMIT 1',
    [user.id]
  );
  const fresh = rows[0];

  return ok({
    ok: true,
    qris_info: fresh?.qris_static ? validateQris(fresh.qris_static) : null,
    settings: {
      qris_static: fresh?.qris_static || '',
      payment_provider: fresh?.payment_provider === 'dana' ? 'dana' : 'gopay',
      webhook_url: fresh?.webhook_url || '',
      expiry_minutes: Number(fresh?.expiry_minutes) || 15,
      markup_type: fresh?.markup_type === 'fixed' ? 'fixed' : 'percent',
      markup_value: Number(fresh?.markup_value ?? 0),
    },
  });
}
