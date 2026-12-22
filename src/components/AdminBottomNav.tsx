'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './NavIcon';

const NAV = [
  { href: '/admin', label: 'Ringkasan', icon: 'home' as const },
  { href: '/admin/invoices', label: 'Invoice', icon: 'receipt' as const },
  { href: '/admin/payments', label: 'Buat QRIS', icon: 'receipt' as const },
  { href: '/admin/users', label: 'Merchant', icon: 'users' as const },
  { href: '/admin/settings', label: 'Pengaturan', icon: 'sliders' as const },
];

export default function AdminBottomNav() {
  const pathname = usePathname();
  return (
    <nav className="bottom-nav" aria-label="Menu admin">
      {NAV.map((item) => {
        const active = item.href === '/admin' ? pathname === item.href : pathname.startsWith(item.href);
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
