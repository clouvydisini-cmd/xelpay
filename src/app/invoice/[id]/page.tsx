'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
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

export default function InvoicePage() {
  const params = useParams();
  const id = String(params?.id ?? '');
  const [invoice, setInvoice] = useState<any>(null);
  const [notFound, setNotFound] = useState(false);
  const [remaining, setRemaining] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    const res = await apiFetch(`/api/public/subscriptions/${id}`);
    if (res.status === 404) {
      setNotFound(true);
      return;
    }
    if (res.ok) setInvoice(res.data.invoice);
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!invoice || invoice.status !== 'pending') return;
    const tick = () => {
      const left = Math.floor((new Date(invoice.expires_at).getTime() - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0) load();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [invoice, load]);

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
            <h2>Invoice tidak ditemukan</h2>
            <p className="small muted">
              <Link href="/dashboard/billing">Kembali ke menu Langganan</Link>
            </p>
          </>
        )}

        {!notFound && !invoice && <div className="spinner" aria-label="Memuat" />}

        {invoice && invoice.status === 'pending' && (
          <>
            <div className="small muted">Langganan XelPay</div>
            <h2 style={{ marginBottom: 2 }}>Paket {invoice.plan_name || invoice.plan_code}</h2>
            <div className="pay-amount">{rupiah(invoice.amount)}</div>
            <div className="small muted">
              Harga paket {rupiah(invoice.base_amount ?? invoice.amount)}
              {invoice.unique_code > 0 ? ` + kode unik ${rupiah(invoice.unique_code)}` : ''}
            </div>
            <div className="pay-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/invoice/${invoice.id}/qr.svg`} alt={`QRIS ${rupiah(invoice.amount)}`} />
            </div>
            <div className="badge sky">⏱ Bayar dalam {formatCountdown(remaining)}</div>
            <p className="small muted" style={{ marginTop: 12, marginBottom: 0 }}>
              Scan QR dengan GoPay atau aplikasi QRIS lain. Pembayaran masuk ke QRIS admin XelPay. Setelah terkonfirmasi
              (otomatis lewat listener admin atau manual oleh admin), akun Anda langsung aktif.
            </p>
            <div className="pay-footer">
              Berlaku sampai {tanggal(invoice.expires_at)}
              <br />
              <span className="mono">{invoice.id}</span>
            </div>
          </>
        )}

        {invoice && invoice.status === 'paid' && (
          <>
            <div className="status-icon ok">✓</div>
            <h2>Pembayaran Diterima</h2>
            <div className="pay-amount">{rupiah(invoice.amount)}</div>
            <p className="small muted">
              Paket <strong>{invoice.plan_name || invoice.plan_code}</strong> sudah aktif
              {invoice.paid_at ? ` sejak ${tanggal(invoice.paid_at)}` : ''}.
            </p>
            <Link href="/dashboard" className="btn btn-primary btn-block">
              Buka Dashboard
            </Link>
            <div className="pay-footer">
              <span className="mono">{invoice.id}</span>
            </div>
          </>
        )}

        {invoice && invoice.status === 'expired' && (
          <>
            <div className="status-icon warn">⏱</div>
            <h2>Invoice Kedaluwarsa</h2>
            <div className="pay-amount">{rupiah(invoice.amount)}</div>
            <p className="small muted">Batas waktu pembayaran sudah lewat. Buat invoice baru dari menu Langganan.</p>
            <Link href="/dashboard/billing" className="btn btn-primary btn-block">
              Buat Invoice Baru
            </Link>
            <div className="pay-footer">
              <span className="mono">{invoice.id}</span>
            </div>
          </>
        )}

        {invoice && invoice.status === 'canceled' && (
          <>
            <div className="status-icon bad">✕</div>
            <h2>Invoice Dibatalkan</h2>
            <div className="pay-amount">{rupiah(invoice.amount)}</div>
            <p className="small muted">Invoice ini sudah dibatalkan. Buat invoice baru dari menu Langganan bila perlu.</p>
            <Link href="/dashboard/billing" className="btn btn-primary btn-block">
              Ke Menu Langganan
            </Link>
            <div className="pay-footer">
              <span className="mono">{invoice.id}</span>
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
