'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { apiFetch, rupiah, tanggal } from '@/lib/format';

function formatCountdown(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function PayPage() {
  const params = useParams();
  const id = String(params?.id ?? '');
  const [data, setData] = useState<any>(null);
  const [notFound, setNotFound] = useState(false);
  const [remaining, setRemaining] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    const res = await apiFetch(`/api/public/payments/${id}`);
    if (res.status === 404) {
      setNotFound(true);
      return;
    }
    if (res.ok) setData(res.data);
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!data || data.status !== 'pending') return;
    const tick = () => {
      const left = Math.floor((new Date(data.expires_at).getTime() - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0) load();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [data, load]);

  return (
    <div className="pay-wrap">
      <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, maxWidth: 430 }}>
        <Logo href="/" />
        <ThemeToggle />
      </div>

      <div className="pay-card">
        {notFound && (
          <>
            <div className="status-icon bad">✕</div>
            <h2>Pembayaran tidak ditemukan</h2>
            <p className="small muted">Periksa kembali link dari penjual.</p>
          </>
        )}

        {!notFound && !data && <div className="spinner" aria-label="Memuat" />}

        {data && data.status === 'pending' && (
          <>
            <div className="small muted">Bayar ke</div>
            <h2 style={{ marginBottom: 2 }}>{data.merchant_name}</h2>
            {data.merchant_city && <div className="small muted">{data.merchant_city}</div>}
            <div className="pay-amount">{rupiah(data.amount)}</div>
            {(data.markup_amount > 0 || data.unique_code > 0) && (
              <div className="small muted">
                Harga {rupiah(data.base_amount)}
                {data.markup_amount > 0 ? ` + markup ${rupiah(data.markup_amount)}` : ''}
                {data.unique_code > 0 ? ` + kode unik ${rupiah(data.unique_code)}` : ''}
              </div>
            )}
            {data.description && <div className="small muted">{data.description}</div>}
            <div className="pay-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/pay/${data.id}/qr.svg`} alt={`QRIS ${rupiah(data.amount)}`} />
            </div>
            <div className="badge sky">⏱ Menunggu pembayaran · {formatCountdown(remaining)}</div>
            <p className="small muted" style={{ marginTop: 12, marginBottom: 0 }}>
              Scan QR dengan aplikasi e-wallet atau m-banking yang mendukung QRIS. Nominal sudah terisi otomatis.
              Halaman ini berubah sendiri setelah pembayaran dikonfirmasi.
            </p>
            <div className="pay-footer">
              Bayar sebelum {tanggal(data.expires_at)}
              <br />
              <span className="mono">{data.id}</span>
            </div>
          </>
        )}

        {data && data.status === 'paid' && (
          <>
            <div className="status-icon ok">✓</div>
            <h2>Pembayaran Berhasil</h2>
            <div className="pay-amount">{rupiah(data.amount)}</div>
            <p className="small muted">
              Diterima oleh <strong>{data.merchant_name}</strong>
              {data.paid_at ? ` pada ${tanggal(data.paid_at)}` : ''}.
            </p>
            {data.description && <div className="small muted">{data.description}</div>}
            <div className="pay-footer">
              Simpan halaman ini sebagai bukti pembayaran.
              <br />
              <span className="mono">{data.id}</span>
            </div>
          </>
        )}

        {data && data.status === 'expired' && (
          <>
            <div className="status-icon warn">⏱</div>
            <h2>QR Kedaluwarsa</h2>
            <div className="pay-amount">{rupiah(data.amount)}</div>
            <p className="small muted">
              Batas waktu pembayaran sudah lewat. Minta link pembayaran baru ke penjual bila Anda tetap ingin membayar.
            </p>
            <div className="pay-footer">
              <span className="mono">{data.id}</span>
            </div>
          </>
        )}

        {data && data.status === 'canceled' && (
          <>
            <div className="status-icon bad">✕</div>
            <h2>Pembayaran Dibatalkan</h2>
            <div className="pay-amount">{rupiah(data.amount)}</div>
            <p className="small muted">Transaksi ini sudah dibatalkan oleh penjual.</p>
            <div className="pay-footer">
              <span className="mono">{data.id}</span>
            </div>
          </>
        )}
      </div>

      <p className="center small muted" style={{ marginTop: 16 }}>
        Diproses oleh <strong>XelPay</strong> · Payment Gateway QRIS
      </p>
    </div>
  );
}
