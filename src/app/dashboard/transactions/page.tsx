'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import PaymentItem from '@/components/PaymentItem';
import { apiFetch, errorMessage, rupiah } from '@/lib/format';

export default function TransactionsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'paid' | 'expired' | 'canceled'>('all');

  const load = useCallback(async (showError = false) => {
    const res = await apiFetch('/api/merchant/overview');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!res.ok) {
      if (showError) setError(errorMessage(res.data, 'Gagal memuat transaksi.'));
      return;
    }
    setData(res.data);
    setError(null);
  }, []);

  useEffect(() => {
    load(true);
    const timer = setInterval(() => load(false), 10_000);
    return () => clearInterval(timer);
  }, [load]);

  async function handlePaid(id: string) {
    setActionError(null);
    const res = await apiFetch(`/api/merchant/payments/${id}/paid`, { method: 'POST' });
    if (!res.ok) setActionError(errorMessage(res.data, 'Gagal mengubah status.'));
    await load(false);
  }

  async function handleCancel(id: string) {
    if (!window.confirm('Batalkan transaksi ini?')) return;
    setActionError(null);
    const res = await apiFetch(`/api/merchant/payments/${id}/cancel`, { method: 'POST' });
    if (!res.ok) setActionError(errorMessage(res.data, 'Gagal membatalkan transaksi.'));
    await load(false);
  }

  if (!data) {
    return (
      <>
        {error && <div className="alert danger">{error}</div>}
        <div className="spinner" aria-label="Memuat" />
      </>
    );
  }

  const payments = data.payments.filter((p: any) => filter === 'all' || p.status === filter);
  const stats = data.stats;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Transaksi</h1>
          <p className="small muted mb-0">
            {stats.total_payments} total · {stats.paid_payments} lunas · {rupiah(stats.paid_amount)} diterima
          </p>
        </div>
        <Link href="/dashboard/create" className="btn btn-primary btn-sm">
          Buat QRIS
        </Link>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {actionError && <div className="alert danger">{actionError}</div>}

      <div className="chips" role="tablist" aria-label="Filter status">
        {(
          [
            ['all', 'Semua'],
            ['pending', 'Menunggu'],
            ['paid', 'Lunas'],
            ['expired', 'Kedaluwarsa'],
            ['canceled', 'Dibatalkan'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`chip ${filter === value ? 'active' : ''}`}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {payments.length === 0 ? (
        <div className="empty-box small muted">Tidak ada transaksi.</div>
      ) : (
        <div className="stack-sm">
          {payments.map((p: any) => (
            <PaymentItem key={p.id} payment={p} onPaid={handlePaid} onCancel={handleCancel} />
          ))}
        </div>
      )}
    </div>
  );
}
