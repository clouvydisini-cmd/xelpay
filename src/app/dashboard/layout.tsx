'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import BottomNav from '@/components/BottomNav';
import { apiFetch } from '@/lib/format';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/auth/me').then((res) => {
      if (!active) return;
      if (res.status === 401) {
        setRedirecting(true);
        router.replace('/login');
        return;
      }
      if (res.ok && res.data?.user?.role === 'admin') {
        setRedirecting(true);
        router.replace('/admin');
        return;
      }
      if (res.ok) setUser(res.data.user);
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

  if (!user && redirecting) return null;

  return (
    <>
      <header className="app-header">
        <div className="container inner">
          <Logo href="/dashboard" />
          <div className="actions">
            <ThemeToggle />
            <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
              Keluar
            </button>
          </div>
        </div>
      </header>
      <main className="container page page-with-nav">
        {user ? (
          children
        ) : (
          <div className="spinner" aria-label="Memuat" />
        )}
      </main>
      {user && <BottomNav />}
    </>
  );
}
