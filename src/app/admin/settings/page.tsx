'use client';

import Link from 'next/link';

const ITEMS = [
  { href: '/admin/settings/plans', title: 'Paket & Harga', sub: 'Basic, VIP, harga, kuota, durasi' },
  { href: '/admin/settings/qris', title: 'QRIS Admin', sub: 'QRIS penerima pembayaran langganan' },
  { href: '/admin/settings/keys', title: 'API Key & Listener', sub: 'Kunci admin, token XEL:, riwayat notifikasi' },
  { href: '/admin/settings/listener-download', title: 'Download App Listener', sub: 'Link download APK untuk user' },
];

export default function AdminSettingsPage() {
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Pengaturan</h1>
          <p className="small muted mb-0">Paket, QRIS admin, dan integrasi.</p>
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
