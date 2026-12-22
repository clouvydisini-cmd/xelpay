'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage } from '@/lib/format';

export default function DownloadListenerPage() {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch('/api/listener/download');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat link download.'));
      setLoading(false);
      return;
    }
    setUrl(res.data.url || '');
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
  }, [load]);

  return (
    <div className="stack">
      <div className="subpage-head">
        <Link href="/dashboard/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>Download App Listener</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}

      <div className="card">
        <h3>App Listener Android</h3>
        <p className="small muted">
          App listener membaca semua notifikasi yang mengandung kata pembayaran, qris, dan diterima, lalu otomatis menandai transaksi XelPay sebagai lunas.
        </p>

        {loading ? (
          <div className="spinner" aria-label="Memuat" />
        ) : url ? (
          <div className="actions" style={{ marginTop: 10 }}>
            <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer">
              Download APK
            </a>
          </div>
        ) : (
          <div className="alert warn" style={{ marginTop: 10 }}>
            Link download belum diatur oleh admin.
          </div>
        )}
      </div>

      <div className="card">
        <h3>Cara memasang</h3>
        <ol className="plain-list small numbered">
          <li>Download APK, lalu pasang di HP yang terpasang GoPay Merchant.</li>
          <li>
            Buka app, isi URL <code>{origin}</code>, lalu login dengan email dan kata sandi akun XelPay. Token terisi
            otomatis.
          </li>
          <li>Aktifkan akses notifikasi. App membaca semua notifikasi yang mengandung kata pembayaran, qris, dan diterima.</li>
          <li>Uji dengan membuat transaksi, lalu bayar. Status akan otomatis berubah.</li>
        </ol>
      </div>

      <div className="card">
        <h3>Token listener</h3>
        <p className="small muted mb-0">
          Token bisa dilihat di halaman <Link href="/dashboard/listener">App Listener</Link>. Jangan dibagikan.
        </p>
      </div>
    </div>
  );
}
