'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import Logo from '@/components/Logo';

export default function DocsPage() {
  const [origin, setOrigin] = useState('https://domain-anda.com');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  return (
    <>
      <SiteHeader />
      <main className="container page">
        <div className="page-head">
          <div>
            <h1>Dokumentasi API</h1>
            <p className="small muted mb-0">Semua permintaan dan respons memakai JSON.</p>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h3>Base URL &amp; autentikasi</h3>
            <p className="small muted">
              Base URL: <code>{origin}</code>. Kirim API key lewat header <code>X-API-Key</code>.
            </p>
            <ul className="plain-list small">
              <li>API key: <code>xel_...</code></li>
              <li>Token listener: <code>XEL:...</code></li>
              <li>Webhook secret: <code>xel_whs_...</code></li>
              <li>ID transaksi: <code>xel_trx:...</code></li>
              <li>ID invoice: <code>xel_inv:...</code></li>
            </ul>
          </div>

          <div className="card">
            <div className="endpoint"><span className="method">POST</span> /api/v1/payments</div>
            <p className="small muted">Buat pembayaran QRIS dinamis.</p>
            <pre className="code-block">{`curl -X POST ${origin}/api/v1/payments \\
  -H "X-API-Key: xel_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount": 25000, "description": "Pesanan #1024"}'`}</pre>
            <pre className="code-block">{`{
  "id": "xel_trx:8f2c1a9b...",
  "base_amount": 25000,
  "markup_amount": 0,
  "unique_code": 57,
  "amount": 25057,
  "status": "pending",
  "checkout_url": "${origin}/pay/xel_trx:8f2c1a9b...",
  "qr_url": "${origin}/pay/xel_trx:8f2c1a9b.../qr.svg",
  "qr_string": "000201010212...6304ABCD"
}`}</pre>
            <p className="small muted mb-0">
              <code>amount</code> adalah total bayar: nominal + markup akun + kode unik 1–200.
            </p>
          </div>

          <div className="card">
            <h3>Endpoint lain</h3>
            <div className="stack-sm">
              <div><span className="endpoint"><span className="method">GET</span> /api/v1/payments/:id</span><p className="small muted mb-0">Cek status transaksi.</p></div>
              <div><span className="endpoint"><span className="method">POST</span> /api/v1/payments/:id/cancel</span><p className="small muted mb-0">Batalkan transaksi pending.</p></div>
              <div><span className="endpoint"><span className="method">GET</span> /api/v1/me</span><p className="small muted mb-0">Info akun, paket, dan kuota.</p></div>
            </div>
            <p className="small muted" style={{ marginTop: 10, marginBottom: 0 }}>
              Akun admin juga punya API key dan bisa memakai endpoint pembayaran tanpa langganan atau kuota.
            </p>
          </div>

          <div className="card">
            <h3>Listener Android</h3>
            <p className="small muted">
              App listener membaca semua notifikasi yang mengandung kata pembayaran, qris, dan diterima. Login memakai akun web XelPay lewat{' '}
              <code>POST /api/listener/login</code>; token <code>XEL:...</code> terisi otomatis.
            </p>
            <pre className="code-block">{`curl -X POST ${origin}/api/listener/login \\
  -H "Content-Type: application/json" \\
  -d '{"email": "nama@toko.com", "password": "rahasia"}'`}</pre>
            <pre className="code-block">{`curl -X POST ${origin}/api/listener/notifications \\
  -H "Authorization: Bearer XEL:..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount": 25057, "title": "GoPay Merchant", "text": "Anda menerima Rp25.057"}'`}</pre>
          </div>

          <div className="card">
            <h3>Webhook</h3>
            <p className="small muted">
              XelPay mengirim <code>POST</code> ke URL webhook Anda dengan body{' '}
              <code>{'{ event, sent_at, data }'}</code>.
            </p>
            <pre className="code-block">{`X-Webhook-Event: payment.paid | payment.expired | payment.canceled
X-Webhook-Signature: sha256=HMAC_SHA256(body, webhook_secret)`}</pre>
          </div>

          <div className="alert warn">
            <strong>Batas penting:</strong> QRIS statis GoPay Merchant tidak mengirim callback resmi ke server luar.
            Konfirmasi otomatis bergantung pada notifikasi di HP tempat GoPay Merchant terpasang. Bila HP mati atau
            notifikasi dimatikan, konfirmasi manual dari dashboard tetap bisa.
          </div>
        </div>
      </main>
      <footer className="site-footer">
        <div className="container inner">
          <Logo href="/" />
          <span className="actions">
            <Link href="/">Beranda</Link>
            <Link href="/login">Masuk</Link>
            <Link href="/register">Daftar</Link>
          </span>
        </div>
      </footer>
    </>
  );
}
