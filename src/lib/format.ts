export function rupiah(n: number | null | undefined): string {
  const value = Number(n ?? 0);
  return `Rp ${value.toLocaleString('id-ID')}`;
}

export function tanggal(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export function statusBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case 'paid':
      return { label: 'Lunas', cls: 'ok' };
    case 'pending':
      return { label: 'Menunggu', cls: 'sky' };
    case 'expired':
      return { label: 'Kedaluwarsa', cls: 'warn' };
    case 'canceled':
      return { label: 'Dibatalkan', cls: 'danger' };
    default:
      return { label: status, cls: '' };
  }
}

export function accountStateBadge(state: string): { label: string; cls: string } {
  switch (state) {
    case 'active':
      return { label: 'Aktif', cls: 'ok' };
    case 'suspended':
      return { label: 'Dinonaktifkan', cls: 'danger' };
    case 'expired':
      return { label: 'Kedaluwarsa', cls: 'warn' };
    default:
      return { label: 'Belum aktif', cls: '' };
  }
}

export interface ApiResult<T = any> {
  ok: boolean;
  status: number;
  data: T;
}

export async function apiFetch<T = any>(
  url: string,
  opts: { method?: string; json?: unknown; headers?: Record<string, string> } = {}
): Promise<ApiResult<T>> {
  const method = opts.method || (opts.json !== undefined ? 'POST' : 'GET');
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  let body: string | undefined;
  if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  }
  try {
    const res = await fetch(url, { method, headers, body, cache: 'no-store', credentials: 'same-origin' });
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: 'Tidak dapat terhubung ke server.' } as unknown as T };
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function errorMessage(data: any, fallback = 'Terjadi kesalahan.'): string {
  if (!data) return fallback;
  if (typeof data.error === 'string') return data.error;
  if (Array.isArray(data.details) && data.details.length > 0) return data.details.join(' ');
  return fallback;
}
