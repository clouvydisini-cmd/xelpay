'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { apiFetch, errorMessage } from '@/lib/format';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await apiFetch('/api/auth/register', { json: { name, email, password } });
    setLoading(false);
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal mendaftar.'));
      return;
    }
    router.push('/dashboard/billing');
    router.refresh();
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-top">
          <Logo href="/" />
          <ThemeToggle />
        </div>
        <h1 style={{ fontSize: '1.5rem' }}>Daftar akun XelPay</h1>
        <p className="small muted">Setelah daftar, pilih paket langganan untuk mengaktifkan layanan.</p>

        {error && <div className="alert danger">{error}</div>}

        <form onSubmit={onSubmit} style={{ marginTop: 14 }}>
          <label className="field">
            <span>Nama toko / Anda</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Toko Berkah"
              autoComplete="name"
              required
              minLength={2}
              maxLength={120}
            />
          </label>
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
            <span>Kata sandi (minimal 6 karakter)</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              required
              minLength={6}
              maxLength={100}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Membuat akun...' : 'Daftar'}
          </button>
        </form>

        <p className="small muted center" style={{ marginTop: 16, marginBottom: 0 }}>
          Sudah punya akun? <Link href="/login">Masuk di sini</Link>
        </p>
      </div>
    </div>
  );
}
