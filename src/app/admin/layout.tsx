'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import AdminBottomNav from '@/components/AdminBottomNav';
import { apiFetch } from '@/lib/format';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<{ name: string } | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch('/api/auth/me').then((res) => {
      if (!active) return;
      if (res.status === 401) {
        router.replace('/login');
        return;
      }
      if (res.ok && res.data?.user?.role !== 'admin') {
        router.replace('/dashboard');
        return;
      }
      if (res.ok) setAdmin(res.data.user);
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function logout() {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  return (
    <>
      <header className="app-header">
        <div className="container inner">
          <Logo href="/admin" />
          <div className="actions">
            <span className="badge sky">Admin</span>
            <ThemeToggle />
            <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
              Keluar
            </button>
          </div>
        </div>
      </header>
      <main className="container page page-with-nav">
        {admin ? children : <div className="spinner" aria-label="Memuat" />}
      </main>
      {admin && <AdminBottomNav />}
    </>
  );
}
