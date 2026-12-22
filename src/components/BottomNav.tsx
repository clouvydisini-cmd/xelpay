'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './NavIcon';

const NAV = [
  { href: '/dashboard', label: 'Beranda', icon: 'home' as const, match: ['/dashboard'] },
  { href: '/dashboard/create', label: 'Buat QRIS', icon: 'receipt' as const, match: ['/dashboard/create'] },
  { href: '/dashboard/transactions', label: 'Transaksi', icon: 'list' as const, match: ['/dashboard/transactions'] },
  { href: '/dashboard/billing', label: 'Langganan', icon: 'card' as const, match: ['/dashboard/billing'] },
  {
    href: '/dashboard/settings',
    label: 'Pengaturan',
    icon: 'sliders' as const,
    match: ['/dashboard/settings', '/dashboard/keys', '/dashboard/listener'],
  },
];

/** Navigasi bawah model web app untuk dashboard merchant. */
export default function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="bottom-nav" aria-label="Menu dashboard">
      {NAV.map((item) => {
        const active =
          item.href === '/dashboard'
            ? pathname === '/dashboard'
            : item.match.some((prefix) => pathname.startsWith(prefix));
        return (
          <Link key={item.href} href={item.href} className={active ? 'active' : ''}>
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
