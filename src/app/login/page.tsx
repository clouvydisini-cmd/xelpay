'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { apiFetch, errorMessage } from '@/lib/format';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await apiFetch('/api/auth/login', { json: { email, password } });
    setLoading(false);
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal masuk.'));
      return;
    }
    router.push(res.data?.redirect || '/dashboard');
    router.refresh();
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-top">
          <Logo href="/" />
          <ThemeToggle />
        </div>
        <h1 style={{ fontSize: '1.5rem' }}>Masuk ke XelPay</h1>
        <p className="small muted">Kelola QRIS dinamis, transaksi, dan langganan Anda.</p>

        {error && <div className="alert danger">{error}</div>}

        <form onSubmit={onSubmit} style={{ marginTop: 14 }}>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@toko.com"
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            <span>Kata sandi</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>

        <p className="small muted center" style={{ marginTop: 16, marginBottom: 0 }}>
          Belum punya akun? <Link href="/register">Daftar sekarang</Link>
        </p>
      </div>
    </div>
  );
}
