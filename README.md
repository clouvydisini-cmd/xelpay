# XelPay — Payment Gateway QRIS

Ubah QRIS statis GoPay Merchant menjadi QRIS dinamis, terima pembayaran dengan konfirmasi
otomatis lewat app listener Android, API, dan webhook.

Stack: **Next.js 16 (App Router) + TypeScript (TSX) + MySQL (mysql2)**.

## Fitur

- **QRIS dinamis**: payload QRIS statis → tag `01=12`, tag `54=nominal`, CRC16 dihitung ulang.
- **Multi-merchant**: daftar, login, dashboard, API key, webhook, log pengiriman.
- **Prefix seragam**: API key `xel_...`, token listener `XEL:...`, webhook secret `xel_whs_...`,
  ID transaksi `xel_trx:...`, ID invoice `xel_inv:...`.
- **Kode unik 1–200**: setiap pembayaran dan invoice langganan mendapat nominal + kode unik
  (Rp1–Rp200) supaya nominal tiap transaksi pending berbeda.
- **Markup per akun**: merchant (dan admin) bisa mengatur markup persen atau rupiah tetap; markup
  ditambahkan ke total yang dibayar pembeli.
- **API untuk semua akun**: merchant dan admin sama-sama bisa membuat pembayaran lewat API key;
  akun admin tanpa langganan/kuota.
- **UI khusus HP (web app)**: manifest PWA, service worker, navigasi bawah, lebar maksimal 480px,
  bisa dipasang ke layar utama HP.
- **Langganan bulanan**:
  - Basic — Rp 3.000 / 30 hari, kuota 100 transaksi
  - VIP — Rp 10.000 / 30 hari, kuota 1.000 transaksi
  - Harga & kuota bisa diubah admin.
- **Pembayaran langganan** memakai QRIS dinamis ke QRIS statis milik admin.
- **Panel admin**: konfirmasi invoice, atur layanan merchant (paket, perpanjang, suspend,
  reset kuota), ubah paket, atur QRIS admin, token listener admin.
- **Auto-acc**: app listener Android ([android-listener/](android-listener/README.md)) hanya
  membaca semua notifikasi yang mengandung kata pembayaran, qris, dan diterima lalu mengirimnya ke `/api/listener/notifications` dengan
  token `XEL:...`. App login memakai akun web XelPay sehingga token terisi otomatis. Token admin
  dipakai untuk auto-aktifkan langganan dan pembayaran admin. App punya navbar bawah (Akun,
  Listener, Pengaturan); di tab Akun ada info akun dan tombol **Buka Web XelPay** yang langsung
  masuk dashboard tanpa login ulang.
- **API v1**: buat transaksi, cek status, batalkan, info akun/kuota.
- **Tema terang & gelap** (biru langit–putih).

## ⚠️ Batasan konfirmasi otomatis

GoPay/GoBiz tidak menyediakan callback resmi untuk merchant perorangan dengan QRIS statis.
Jalur otomatis yang praktis adalah membaca notifikasi pembayaran di HP (app listener).
Bila HP mati/offline atau notifikasi dimatikan, pembayaran tidak terdeteksi otomatis dan
harus dikonfirmasi manual dari dashboard. Untuk otomatis penuh secara resmi, gunakan PJP
berlisensi (Midtrans, Xendit, DOKU, dan sejenisnya).

## Setup

1. Siapkan database MySQL (MySQL 8 / MariaDB) dan user, misalnya:
   ```sql
   CREATE DATABASE xelpay CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'xelpay'@'%' IDENTIFIED BY 'password-kuat';
   GRANT ALL PRIVILEGES ON xelpay.* TO 'xelpay'@'%';
   ```
   Aplikasi juga mencoba membuat database otomatis bila user punya izin.
2. Salin `.env.example` menjadi `.env`, isi kredensial MySQL, `SESSION_SECRET` acak,
   `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`.
3. `npm install`
4. `npm run dev` (port 3000) atau `npm run build && npm start`.
5. Tabel, paket Basic/VIP, dan akun admin dibuat otomatis saat pertama kali jalan.
6. Login admin di `/admin`, isi **QRIS Admin** (menu Pengaturan → QRIS Admin), lalu daftarkan merchant di `/register`.

> Catatan HP: `127.0.0.1` menunjuk ke HP itu sendiri, jadi tidak bisa dipakai dari HP.
> Buka lewat alamat HTTPS publik (misalnya URL preview atau domain hasil deploy).

## Alur singkat

1. Merchant daftar → pilih paket → bayar invoice (QRIS admin) → admin/listener
   mengonfirmasi → akun aktif dengan kuota.
2. Merchant menyimpan QRIS GoPay statis di menu Pengaturan.
3. Merchant membuat transaksi (dashboard/API) → total = nominal + markup + kode unik 1–200 → QR
   dinamis + halaman `/pay/xel_trx:...`.
4. Pembeli scan & bayar → notifikasi GoPay Merchant ditangkap app listener → transaksi
   `paid` → webhook terkirim ke toko merchant.
5. Kuota transaksi berkurang per transaksi yang dibuat pada periode berjalan; bila habis,
   API mengembalikan `403 QUOTA_EXCEEDED` sampai upgrade/periode baru.

## Endpoint utama

| Metode | Path | Auth |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | — / cookie |
| GET | `/api/auth/me` | cookie |
| GET | `/api/public/plans` | — |
| GET | `/api/public/payments/:id`, `/api/public/subscriptions/:id` | — |
| GET | `/pay/:id`, `/pay/:id/qr.svg`, `/invoice/:id`, `/invoice/:id/qr.svg` | — |
| POST | `/api/v1/payments` | `X-API-Key` |
| GET | `/api/v1/payments/:id`, `/api/v1/me` | `X-API-Key` |
| POST | `/api/v1/payments/:id/cancel` | `X-API-Key` |
| POST | `/api/listener/login` | email + kata sandi akun web (memberi token, info akun, tautan web) |
| GET | `/api/listener/account` | `Authorization: Bearer XEL:...` |
| GET | `/api/auth/auto-login?token=...` | token 5 menit dari app (set cookie web) |
| POST | `/api/listener/notifications` | `Authorization: Bearer XEL:...` |
| GET | `/api/merchant/overview`, `/api/merchant/billing` | cookie merchant |
| PUT | `/api/merchant/settings`, POST `/api/merchant/keys`, `/api/merchant/qris/preview`, `/api/merchant/billing/checkout` | cookie |
| POST | `/api/merchant/payments/:id/paid`, `/api/merchant/payments/:id/cancel` | cookie |
| GET | `/api/admin/overview` | cookie admin |
| PUT | `/api/admin/users/:id`, `/api/admin/plans/:code` | cookie admin |
| POST | `/api/admin/subscriptions/:id/paid`, `/api/admin/subscriptions/:id/cancel` | cookie admin |

Webhook: `POST` ke URL merchant, body `{ event, sent_at, data }`, header
`X-Webhook-Signature: sha256=<HMAC_SHA256(body, webhook_secret)>`,
`X-Webhook-Event: payment.paid | payment.expired | payment.canceled`.

## Struktur

- `src/lib/qris.ts` — mesin QRIS (TLV, CRC16, statis → dinamis)
- `src/lib/db.ts` — koneksi MySQL, migrasi tabel, seed paket & admin
- `src/lib/{account,payments,billing,listener,webhook,auth}.ts` — logika domain
- `src/lib/unique.ts` — kode unik 1–200 dan markup
- `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` — aset web app (PWA)
- `src/app/api/**` — route handler API
- `src/app/**` — halaman:
  - publik: `/`, `/docs`, `/login`, `/register`, `/pay/:id`, `/invoice/:id`
  - merchant: `/dashboard`, `/dashboard/transactions`, `/dashboard/billing`,
    `/dashboard/settings` (+ `qris`, `payment`), `/dashboard/keys`, `/dashboard/listener`
  - admin: `/admin`, `/admin/invoices`, `/admin/users`, `/admin/settings` (+ `plans`, `qris`, `keys`)
- `android-listener/` — source app Android (Kotlin)
