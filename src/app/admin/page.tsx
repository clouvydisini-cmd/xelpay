'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage, rupiah, statusBadge, tanggal } from '@/lib/format';

export default function AdminOverviewPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/overview');
    if (res.status === 401 || res.status === 403) {
      window.location.href = res.status === 401 ? '/login' : '/dashboard';
      return;
    }
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat data admin.'));
      return;
    }
    setData(res.data);
    setError(null);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  async function confirmInvoice(id: string) {
    setMsg(null);
    setBusy(true);
    const res = await apiFetch(`/api/admin/subscriptions/${id}/paid`, { method: 'POST' });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal mengonfirmasi invoice.') });
      return;
    }
    setMsg({ kind: 'ok', text: `Invoice ${id} dikonfirmasi lunas.` });
    await load();
  }

  if (!data) {
    return (
      <>
        {error && <div className="alert danger">{error}</div>}
        <div className="spinner" aria-label="Memuat" />
      </>
    );
  }

  const pending = data.invoices.filter((inv: any) => inv.status === 'pending' || inv.status === 'expired').slice(0, 5);
  const qrisReady = Boolean(data.admin.qris_info?.ok);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Ringkasan</h1>
          <p className="small muted mb-0">Panel admin XelPay</p>
        </div>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      <div className="stat-grid">
        <div className="stat-card compact">
          <div className="label">Merchant</div>
          <div className="value">{data.stats.merchants}</div>
          <div className="sub">{data.stats.active_merchants} aktif</div>
        </div>
        <div className="stat-card compact">
          <div className="label">Pendapatan</div>
          <div className="value">{rupiah(data.stats.paid_revenue)}</div>
          <div className="sub">{data.stats.paid_invoices} invoice lunas</div>
        </div>
        <div className="stat-card compact">
          <div className="label">Invoice menunggu</div>
          <div className="value">{data.stats.pending_invoices}</div>
          <div className="sub">Perlu dicek</div>
        </div>
        <div className="stat-card compact">
          <div className="label">QRIS admin</div>
          <div className="value">
            <span className={`badge ${qrisReady ? 'ok' : 'warn'}`}>{qrisReady ? 'Siap' : 'Belum diatur'}</span>
          </div>
          <div className="sub">{qrisReady ? 'Merchant bisa bayar' : 'Atur di Pengaturan'}</div>
        </div>
      </div>

      <div>
        <div className="section-row">
          <h3 className="mb-0">Invoice menunggu</h3>
          <Link href="/admin/invoices" className="small">
            Semua invoice
          </Link>
        </div>
        {pending.length === 0 ? (
          <div className="empty-box small muted">Tidak ada invoice menunggu.</div>
        ) : (
          <div className="stack-sm">
            {pending.map((inv: any) => {
              const b = statusBadge(inv.status);
              return (
                <div key={inv.id} className="item">
                  <div className="item-head">
                    <div>
                      <div className="item-title">{rupiah(inv.amount)}</div>
                      <div className="item-sub">
                        {inv.user_name} · {inv.plan_name || inv.plan_code}
                      </div>
                      <div className="item-sub">{tanggal(inv.created_at)}</div>
                    </div>
                    <span className={`badge ${b.cls}`}>{b.label}</span>
                  </div>
                  <div className="actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => confirmInvoice(inv.id)}>
                      Konfirmasi lunas
                    </button>
                    <Link href={`/invoice/${inv.id}`} className="btn btn-ghost btn-sm">
                      Halaman
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
