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
            <h1>Dokumentasi API Gateway</h1>
            <p className="small muted mb-0">
              REST API pembayaran QRIS XelPay. Semua permintaan dan respons memakai JSON.
            </p>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h3>Daftar isi</h3>
            <ul className="plain-list small">
              <li><a href="#apikey">API key &amp; autentikasi</a></li>
              <li><a href="#status">Status pembayaran</a></li>
              <li><a href="#payments">POST /api/v1/payments</a></li>
              <li><a href="#cek">GET /api/v1/payments/:id</a></li>
              <li><a href="#batal">POST /api/v1/payments/:id/cancel</a></li>
              <li><a href="#me">GET /api/v1/me</a></li>
              <li><a href="#error">Kode error</a></li>
              <li><a href="#webhook">Webhook</a></li>
              <li><a href="#listener">Listener Android</a></li>
            </ul>
          </div>

          <div className="card" id="apikey">
            <h3>Base URL &amp; API key</h3>
            <p className="small muted">
              Base URL: <code>{origin}</code>. Setiap permintaan API dikirim dengan header{' '}
              <code>X-API-Key</code> berisi API key akun Anda.
            </p>
            <ul className="plain-list small">
              <li>API key: <code>xel_...</code> (header <code>X-API-Key</code>)</li>
              <li>Token listener: <code>XEL:...</code> (header <code>Authorization: Bearer XEL:...</code>)</li>
              <li>Webhook secret: <code>xel_whs_...</code> (verifikasi tanda tangan webhook)</li>
              <li>ID transaksi: <code>xel_trx:...</code></li>
              <li>ID invoice: <code>xel_inv:...</code></li>
            </ul>
            <p className="small muted">
              API key ada di menu <Link href="/dashboard/keys">Dashboard → Kunci API</Link>. Simpan di server
              Anda. Jangan taruh API key di kode frontend atau aplikasi publik. Bila key bocor, ganti dari menu
              tersebut; key lama langsung tidak berlaku.
            </p>
            <pre className="code-block">{`X-API-Key: xel_xxxxxxxxxxxxxxxxxxxxxxxx
Content-Type: application/json`}</pre>
            <p className="small muted mb-0">
              Akun admin juga punya API key dan bisa memakai endpoint pembayaran tanpa langganan atau kuota.
              Akun merchant wajib langganan aktif, punya kuota, dan sudah menyimpan QRIS GoPay di Pengaturan.
            </p>
          </div>

          <div className="card" id="status">
            <h3>Status pembayaran</h3>
            <ul className="plain-list small mb-0">
              <li><code>pending</code> — menunggu pembayaran sampai <code>expires_at</code>.</li>
              <li><code>paid</code> — sudah dibayar (lewat listener HP atau konfirmasi manual).</li>
              <li><code>expired</code> — lewat <code>expires_at</code> sebelum dibayar.</li>
              <li><code>canceled</code> — dibatalkan lewat API atau dashboard.</li>
            </ul>
          </div>

          <div className="card" id="payments">
            <div className="endpoint"><span className="method">POST</span> /api/v1/payments</div>
            <p className="small muted">Buat pembayaran QRIS dinamis.</p>
            <div className="table-wrap"><table className="table small">
              <thead>
                <tr><th>Field</th><th>Wajib</th><th>Keterangan</th></tr>
              </thead>
              <tbody>
                <tr><td><code>amount</code></td><td>Ya</td><td>Nominal rupiah (bilangan bulat), 1 sampai 99.999.999.999.</td></tr>
                <tr><td><code>reference</code></td><td> Tidak</td><td>ID pesanan Anda, teks maksimal 64 karakter.</td></tr>
                <tr><td><code>description</code></td><td>Tidak</td><td>Keterangan, teks maksimal 200 karakter.</td></tr>
                <tr><td><code>expires_in</code></td><td>Tidak</td><td>Masa berlaku dalam detik, 60 sampai 86400. Default ikut pengaturan akun.</td></tr>
              </tbody>
            </table></div>
            <pre className="code-block">{`curl -X POST ${origin}/api/v1/payments \\\\
  -H "X-API-Key: xel_..." \\\\
  -H "Content-Type: application/json" \\\\
  -d '{"amount": 25000, "reference": "ORDER-1024", "description": "Pesanan #1024"}'`}</pre>
            <pre className="code-block">{`{
  "id": "xel_trx:8f2c1a9b...",
  "reference": "ORDER-1024",
  "description": "Pesanan #1024",
  "base_amount": 25000,
  "markup_amount": 0,
  "unique_code": 57,
  "amount": 25057,
  "status": "pending",
  "paid_via": null,
  "created_at": "2026-01-01T10:00:00.000Z",
  "expires_at": "2026-01-01T10:15:00.000Z",
  "paid_at": null,
  "qr_string": "000201010212...6304ABCD",
  "qr_url": "${origin}/pay/xel_trx:8f2c1a9b.../qr.svg",
  "checkout_url": "${origin}/pay/xel_trx:8f2c1a9b..."
}`}</pre>
            <ul className="plain-list small mb-0">
              <li><code>amount</code> adalah total bayar: nominal + markup akun + kode unik 1–200.</li>
              <li>Simpan <code>id</code> atau <code>reference</code> untuk mencocokkan webhook.</li>
              <li>Tampilkan <code>checkout_url</code>, <code>qr_url</code>, atau <code>qr_string</code> ke pembeli.</li>
              <li>Status berhasil: <code>201</code>.</li>
            </ul>
          </div>

          <div className="card" id="cek">
            <div className="endpoint"><span className="method">GET</span> /api/v1/payments/:id</div>
            <p className="small muted">Cek status transaksi. Mengembalikan objek pembayaran yang sama seperti saat dibuat.</p>
            <pre className="code-block">{`curl ${origin}/api/v1/payments/xel_trx:8f2c1a9b... \\\\
  -H "X-API-Key: xel_..."`}</pre>
            <p className="small muted mb-0">
              Contoh respons: <code>{'{"id":"xel_trx:...","status":"paid","amount":25057,...}'}</code>. Bila sudah
              lewat <code>expires_at</code>, status otomatis menjadi <code>expired</code>.
            </p>
          </div>

          <div className="card" id="batal">
            <div className="endpoint"><span className="method">POST</span> /api/v1/payments/:id/cancel</div>
            <p className="small muted mb-0">
              Batalkan transaksi berstatus <code>pending</code> atau <code>expired</code>. Bila sudah{' '}
              <code>paid</code>, server membalas <code>409</code>. Bila sudah <code>canceled</code>, server membalas{' '}
              <code>200</code> dengan data transaksi.
            </p>
          </div>

          <div className="card" id="me">
            <div className="endpoint"><span className="method">GET</span> /api/v1/me</div>
            <p className="small muted">Info akun, paket, kuota, dan status QRIS.</p>
            <pre className="code-block">{`curl ${origin}/api/v1/me \\\\
  -H "X-API-Key: xel_..."`}</pre>
            <pre className="code-block">{`{
  "account": {
    "id": 12,
    "email": "nama@toko.com",
    "name": "Toko Anda",
    "role": "merchant",
    "state": "inactive | active | expired | suspended",
    "active": true,
    "plan": { "code": "basic", "name": "Basic", "quota": 500, "duration_days": 30 },
    "quota_used": 12,
    "quota_limit": 500,
    "remaining": 488,
    "can_create_payment": true,
    "message": "Langganan aktif."
  },
  "qris_ready": true
}`}</pre>
          </div>

          <div className="card" id="error">
            <h3>Kode error</h3>
            <p className="small muted">Respons gagal selalu berbentuk <code>{'{"code": "...", "error": "..."}'}</code>.</p>
            <div className="table-wrap"><table className="table small mb-0">
              <thead>
                <tr><th>HTTP</th><th>code</th><th>Arti</th></tr>
              </thead>
              <tbody>
                <tr><td>401</td><td>-</td><td>API key tidak valid atau tidak dikirim.</td></tr>
                <tr><td>403</td><td><code>SUBSCRIPTION_INACTIVE</code></td><td>Langganan belum aktif.</td></tr>
                <tr><td>403</td><td><code>SUBSCRIPTION_EXPIRED</code></td><td>Langganan sudah berakhir.</td></tr>
                <tr><td>403</td><td><code>ACCOUNT_SUSPENDED</code></td><td>Akun dinonaktifkan admin.</td></tr>
                <tr><td>403</td><td><code>QUOTA_EXCEEDED</code></td><td>Kuota transaksi habis.</td></tr>
                <tr><td>404</td><td>-</td><td>Transaksi tidak ditemukan.</td></tr>
                <tr><td>409</td><td><code>QRIS_NOT_SET</code></td><td>QRIS statis belum disimpan di Pengaturan.</td></tr>
                <tr><td>422</td><td>-</td><td>Input tidak valid (amount, reference, description, expires_in).</td></tr>
              </tbody>
            </table></div>
          </div>

          <div className="card" id="webhook">
            <h3>Webhook</h3>
            <p className="small muted">
              Atur URL webhook di menu <Link href="/dashboard/settings/payment">Dashboard → Pembayaran &amp; Webhook</Link>{' '}
              (harus http atau https). XelPay mengirim <code>POST</code> JSON ke URL tersebut saat status pembayaran
              berubah. Tidak perlu mendaftar ulang; URL langsung dipakai.
            </p>
            <div className="table-wrap"><table className="table small">
              <thead>
                <tr><th>Event</th><th>Kapan dikirim</th></tr>
              </thead>
              <tbody>
                <tr><td><code>payment.paid</code></td><td>Pembayaran lunas lewat listener HP atau konfirmasi manual.</td></tr>
                <tr><td><code>payment.expired</code></td><td>Waktu pembayaran habis sebelum dibayar.</td></tr>
                <tr><td><code>payment.canceled</code></td><td>Pembayaran dibatalkan dari API atau dashboard.</td></tr>
                <tr><td><code>webhook.test</code></td><td>Tombol "Kirim tes webhook" di Pengaturan.</td></tr>
              </tbody>
            </table></div>

            <h3 style={{ marginTop: 16 }}>Header</h3>
            <pre className="code-block">{`POST <url-webhook-anda>
Content-Type: application/json
User-Agent: XelPay-Webhook/1.0
X-Webhook-Event: payment.paid | payment.expired | payment.canceled | webhook.test
X-Webhook-Signature: sha256=<HMAC_SHA256(body, webhook_secret)>`}</pre>

            <h3 style={{ marginTop: 16 }}>Body</h3>
            <pre className="code-block">{`{
  "event": "payment.paid",
  "sent_at": "2026-01-01T10:05:00.000Z",
  "data": {
    "id": "xel_trx:8f2c1a9b...",
    "reference": "ORDER-1024",
    "description": "Pesanan #1024",
    "base_amount": 25000,
    "markup_amount": 0,
    "unique_code": 57,
    "amount": 25057,
    "status": "paid",
    "paid_via": "listener | manual",
    "created_at": "2026-01-01T10:00:00.000Z",
    "expires_at": "2026-01-01T10:15:00.000Z",
    "paid_at": "2026-01-01T10:05:00.000Z"
  }
}`}</pre>
            <p className="small muted">
              Untuk <code>webhook.test</code>, <code>data</code> berisi{' '}
              <code>{'{"message":"Ini webhook percobaan dari XelPay.","webhook_url":"..."}'}</code>.
            </p>

            <h3 style={{ marginTop: 16 }}>Verifikasi tanda tangan</h3>
            <p className="small muted">
              Ambil <code>webhook_secret</code> dari <Link href="/dashboard/keys">Dashboard → Kunci API</Link>.
              Hitung HMAC-SHA256 dari body mentah (persis seperti diterima) lalu bandingkan dengan isi header
              setelah <code>sha256=</code>. Tolak webhook dengan tanda tangan salah.
            </p>
            <pre className="code-block">{`// Node.js (Express)
import crypto from 'node:crypto';

app.post('/webhook/xelpay', express.json({
  verify: (req, res, buf) => { req.rawBody = buf; }
}), (req, res) => {
  const signature = req.get('X-Webhook-Signature') || '';
  const expected = 'sha256=' + crypto
    .createHmac('sha256', process.env.XELPAY_WEBHOOK_SECRET)
    .update(req.rawBody)
    .digest('hex');
  const ok = signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!ok) return res.sendStatus(401);

  const { event, data } = req.body;
  if (event === 'payment.paid') {
    // tandai pesanan data.reference sudah dibayar
  }
  res.sendStatus(200);
});`}</pre>
            <pre className="code-block">{`<?php
// PHP
$body = file_get_contents('php://input');
$expected = 'sha256=' . hash_hmac('sha256', $body, getenv('XELPAY_WEBHOOK_SECRET'));
$signature = $_SERVER['HTTP_X_WEBHOOK_SIGNATURE'] ?? '';
if (!hash_equals($expected, $signature)) {
    http_response_code(401);
    exit;
}
$payload = json_decode($body, true);
if (($payload['event'] ?? '') === 'payment.paid') {
    // tandai pesanan $payload['data']['reference'] sudah dibayar
}
http_response_code(200);`}</pre>

            <h3 style={{ marginTop: 16 }}>Aturan penting</h3>
            <ul className="plain-list small mb-0">
              <li>Balas dengan status 2xx. Waktu tunggu maksimal 8 detik.</li>
              <li>Pengiriman hanya satu kali, tanpa percobaan ulang otomatis. Bila gagal, status dan pesan error tercatat di Log webhook.</li>
              <li>Proses webhook harus aman diulang. Cocokkan <code>data.id</code> atau <code>data.reference</code>; jangan hanya mengandalkan kode unik.</li>
              <li>Jangan andalkan urutan event. Selalu cek status terbaru lewat <code>GET /api/v1/payments/:id</code> bila ragu.</li>
              <li>Bila URL atau secret webhook diganti, verifikasi memakai nilai baru.</li>
            </ul>
          </div>

          <div className="card" id="listener">
            <h3>Listener Android</h3>
            <p className="small muted">
              App XelPay membaca notifikasi yang mengandung kata pembayaran, qris, dan diterima, lalu mencocokkan
              nominal dengan transaksi pending. Login memakai akun web XelPay lewat{' '}
              <code>POST /api/listener/login</code>; token <code>XEL:...</code> terisi otomatis.
            </p>
            <pre className="code-block">{`curl -X POST ${origin}/api/listener/login \\\\
  -H "Content-Type: application/json" \\\\
  -d '{"email": "nama@toko.com", "password": "rahasia"}'`}</pre>
            <pre className="code-block">{`curl -X POST ${origin}/api/listener/notifications \\\\
  -H "Authorization: Bearer XEL:..." \\\\
  -H "Content-Type: application/json" \\\\
  -d '{"amount": 25057, "title": "GoPay Merchant", "text": "Anda menerima Rp25.057"}'`}</pre>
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
