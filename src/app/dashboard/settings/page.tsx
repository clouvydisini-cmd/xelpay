'use client';

import Link from 'next/link';

const ITEMS = [
  {
    href: '/dashboard/settings/qris',
    title: 'QRIS & Toko',
    sub: 'Penyedia GoPay/DANA, QRIS statis, dan preview QR dinamis',
  },
  {
    href: '/dashboard/settings/payment',
    title: 'Pembayaran & Webhook',
    sub: 'Markup, masa berlaku, URL webhook, log pengiriman',
  },
  {
    href: '/dashboard/keys',
    title: 'Kunci API',
    sub: 'API key xel_ dan webhook secret',
  },
  {
    href: '/dashboard/listener',
    title: 'App Listener',
    sub: 'Token XEL, login app, tes notifikasi, riwayat',
  },
  {
    href: '/dashboard/download',
    title: 'Download App Listener',
    sub: 'Unduh APK app listener',
  },
];

export default function SettingsPage() {
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Pengaturan</h1>
          <p className="small muted mb-0">Kelola toko dan integrasi Anda.</p>
        </div>
      </div>

      <div className="menu-list">
        {ITEMS.map((item) => (
          <Link key={item.href} href={item.href} className="menu-item">
            <div>
              <div className="mi-title">{item.title}</div>
              <div className="mi-sub">{item.sub}</div>
            </div>
            <span className="chev" aria-hidden="true">
              ›
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
