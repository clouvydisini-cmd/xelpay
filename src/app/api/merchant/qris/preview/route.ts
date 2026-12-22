import QRCode from 'qrcode';
import { getSessionUser } from '@/lib/auth';
import { fail, ok, readJson } from '@/lib/http';
import { toDynamic } from '@/lib/qris';
import { pendingPaymentAmounts } from '@/lib/payments';
import { calcMarkup, pickUniqueCode, MAX_AMOUNT } from '@/lib/unique';

/** Preview QRIS dinamis lengkap dengan markup akun dan kode unik (tidak disimpan). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return fail('Belum masuk.', 401);
  if (!user.qris_static) return fail('Simpan QRIS statis terlebih dahulu.', 400);

  const body = await readJson(req);
  let base = body.amount;
  if (typeof base === 'string' && /^\d+$/.test(base.trim())) base = Number(base.trim());
  if (typeof base !== 'number' || !Number.isInteger(base) || base < 1 || base > MAX_AMOUNT) {
    return fail('Nominal harus bilangan bulat rupiah, minimal 1 dan maksimal 99.999.999.999.', 422);
  }

  const markup = calcMarkup(user, base);
  const gross = base + markup;
  if (gross + 200 > MAX_AMOUNT) return fail('Nominal terlalu besar setelah markup dan kode unik.', 422);
  const uniqueCode = pickUniqueCode(gross, await pendingPaymentAmounts(user));
  if (uniqueCode === null) {
    return fail('Terlalu banyak transaksi pending (200 kode unik terpakai).', 409, {
      code: 'UNIQUE_CODE_FULL',
    });
  }
  const total = gross + uniqueCode;

  try {
    const dynamic = toDynamic(user.qris_static, total);
    const svg = await QRCode.toString(dynamic.payload, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 420,
    });
    return ok({
      ok: true,
      base_amount: base,
      markup_amount: markup,
      unique_code: uniqueCode,
      amount: dynamic.amount,
      qr_string: dynamic.payload,
      qr_data_url: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
    });
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Nominal tidak valid.', 422);
  }
}
