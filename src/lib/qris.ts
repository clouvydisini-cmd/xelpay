// Mesin QRIS: parse TLV, validasi CRC16-CCITT, dan konversi statis -> dinamis.

const CRC_POLY = 0x1021;

export interface TlvItem {
  tag: string;
  value: string;
}

/** Hitung CRC16-CCITT (FALSE): poly 0x1021, init 0xFFFF, tanpa reflect/xorout. */
export function crc16(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ CRC_POLY) : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Pecah payload EMVCo/TLV menjadi daftar {tag, value}. */
export function parseTlv(payload: string): TlvItem[] {
  const items: TlvItem[] = [];
  let i = 0;
  while (i < payload.length) {
    if (i + 4 > payload.length) {
      throw new Error(`Payload terpotong pada posisi ${i}.`);
    }
    const tag = payload.slice(i, i + 2);
    const lenStr = payload.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) {
      throw new Error(`Format TLV tidak valid pada posisi ${i}.`);
    }
    const len = Number(lenStr);
    const value = payload.slice(i + 4, i + 4 + len);
    if (value.length !== len) {
      throw new Error(`Panjang nilai tag ${tag} tidak sesuai.`);
    }
    items.push({ tag, value });
    i += 4 + len;
  }
  return items;
}

/** Susun daftar {tag, value} kembali menjadi string TLV. */
export function buildTlv(items: TlvItem[]): string {
  return items
    .map(({ tag, value }) => `${tag}${String(value.length).padStart(2, '0')}${value}`)
    .join('');
}

function cleanPayload(payload: unknown): string {
  // Pengguna sering menempel payload dengan spasi atau baris baru; buang semua whitespace.
  // Buang baris baru/tab, tapi pertahankan spasi yang memang bagian dari nilai (mis. nama merchant).
  const clean = String(payload ?? '').replace(/[^\S ]+/g, '').trim();
  if (!clean) throw new Error('Payload QRIS kosong.');
  if (!/^[\x20-\x7E]+$/.test(clean)) {
    throw new Error('Payload QRIS harus berupa teks ASCII tanpa spasi aneh atau baris baru.');
  }
  return clean;
}

export interface ParsedQris {
  payload: string;
  items: TlvItem[];
  tags: Map<string, string>;
  crcValid: boolean;
  isDynamic: boolean;
  pointOfInitiation: string | null;
  amount: number | null;
  currency: string | null;
  country: string | null;
  merchantName: string;
  merchantCity: string;
  mcc: string | null;
  postalCode: string | null;
}

/** Baca dan uraikan payload QRIS. Melempar error bila struktur TLV rusak. */
export function parseQris(payload: unknown): ParsedQris {
  const clean = cleanPayload(payload);
  const items = parseTlv(clean);

  const tags = new Map<string, string>();
  for (const item of items) tags.set(item.tag, item.value);

  const tag63 = tags.get('63');
  let crcValid = false;
  if (tag63 && /^[0-9A-Fa-f]{4}$/.test(tag63) && clean.slice(-8, -4) === '6304') {
    crcValid = crc16(clean.slice(0, -4)).toUpperCase() === tag63.toUpperCase();
  }

  const pointOfInitiation = tags.get('01') ?? null;
  const amountRaw = tags.get('54');
  const amount =
    amountRaw !== undefined && /^\d+(\.\d{1,2})?$/.test(amountRaw) ? Number(amountRaw) : null;

  return {
    payload: clean,
    items,
    tags,
    crcValid,
    isDynamic: pointOfInitiation === '12',
    pointOfInitiation,
    amount,
    currency: tags.get('53') ?? null,
    country: tags.get('58') ?? null,
    merchantName: tags.get('59') ?? '',
    merchantCity: tags.get('60') ?? '',
    mcc: tags.get('52') ?? null,
    postalCode: tags.get('61') ?? null,
  };
}

export interface QrisInfo {
  crc_valid: boolean;
  is_dynamic: boolean;
  point_of_initiation: string | null;
  merchant_name: string;
  merchant_city: string;
  mcc: string | null;
  currency: string | null;
  country: string | null;
  postal_code: string | null;
  amount: number | null;
  payload_length: number;
}

export interface QrisValidation {
  ok: boolean;
  errors: string[];
  info: QrisInfo | null;
}

/** Validasi payload QRIS statis yang akan dipakai sebagai basis gateway. */
export function validateQris(payload: unknown): QrisValidation {
  const errors: string[] = [];
  let info: QrisInfo | null = null;

  try {
    const parsed = parseQris(payload);
    info = {
      crc_valid: parsed.crcValid,
      is_dynamic: parsed.isDynamic,
      point_of_initiation: parsed.pointOfInitiation,
      merchant_name: parsed.merchantName,
      merchant_city: parsed.merchantCity,
      mcc: parsed.mcc,
      currency: parsed.currency,
      country: parsed.country,
      postal_code: parsed.postalCode,
      amount: parsed.amount,
      payload_length: parsed.payload.length,
    };

    if (!parsed.crcValid) {
      errors.push('CRC QRIS tidak valid. Pastikan payload disalin utuh dari QR asli.');
    }
    if (parsed.tags.get('00') !== '01') {
      errors.push('Tag 00 (versi payload) tidak ditemukan atau bukan "01".');
    }
    if (!parsed.merchantName) {
      errors.push('Nama merchant (tag 59) tidak ditemukan.');
    }
    if (parsed.currency && parsed.currency !== '360') {
      errors.push('Mata uang QRIS bukan Rupiah (kode 360).');
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Payload QRIS tidak valid.');
  }

  return { ok: errors.length === 0, errors, info };
}

/**
 * Ubah payload QRIS statis menjadi dinamis dengan nominal tertentu.
 * - Tag 01 di-set ke "12" (dinamis).
 * - Tag 54 diisi nominal (string bilangan bulat rupiah).
 * - CRC (tag 63) dihitung ulang.
 */
export function toDynamic(payload: string, amount: unknown): { payload: string; amount: number } {
  const nominal =
    typeof amount === 'string' && /^\d+$/.test(amount.trim()) ? Number(amount.trim()) : amount;
  if (typeof nominal !== 'number' || !Number.isInteger(nominal) || nominal < 1) {
    throw new Error('Nominal harus bilangan bulat rupiah minimal 1.');
  }
  if (nominal > 99_999_999_999) {
    throw new Error('Nominal terlalu besar.');
  }

  const parsed = parseQris(payload);
  if (!parsed.crcValid) {
    throw new Error('CRC QRIS statis tidak valid. Periksa kembali payload QRIS.');
  }
  if (parsed.tags.get('00') !== '01') {
    throw new Error('Payload bukan QRIS yang valid (tag 00 harus "01").');
  }
  if (parsed.currency && parsed.currency !== '360') {
    throw new Error('QRIS bukan dalam Rupiah (IDR).');
  }

  const tags = new Map(parsed.tags);
  tags.delete('63');
  tags.set('01', '12');
  tags.set('54', String(nominal));

  const ordered = [...tags.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
  const body = `${buildTlv(ordered.map(([tag, value]) => ({ tag, value })))}6304`;
  const dynamicPayload = body + crc16(body);

  return { payload: dynamicPayload, amount: nominal };
}
