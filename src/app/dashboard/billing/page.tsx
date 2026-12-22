'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { accountStateBadge, apiFetch, errorMessage, rupiah, statusBadge, tanggal } from '@/lib/format';

export default function BillingPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/merchant/billing');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat data langganan.'));
      return;
    }
    setData(res.data);
    setError(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function checkout(code: string) {
    setError(null);
    setBusy(code);
    const res = await apiFetch('/api/merchant/billing/checkout', { json: { plan_code: code } });
    setBusy(null);
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal membuat invoice.'));
      return;
    }
    const id = res.data?.invoice?.id;
    if (id) router.push(`/invoice/${id}`);
  }

  if (!data) {
    return (
      <>
        {error && <div className="alert danger">{error}</div>}
        <div className="spinner" aria-label="Memuat" />
      </>
    );
  }

  const account = data.account;
  const badge = accountStateBadge(account.state);
  const quotaPct =
    account.quota_limit > 0 ? Math.min(100, Math.round((account.quota_used / account.quota_limit) * 100)) : 0;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Langganan</h1>
          <p className="small muted mb-0">Bayar invoice ke QRIS admin, akun aktif otomatis.</p>
        </div>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {!data.admin_qris_ready && (
        <div className="alert warn">Admin belum mendaftarkan QRIS. Aktivasi dilakukan manual oleh admin.</div>
      )}

      <div className="card">
        <div className="item-head">
          <div>
            <div className="item-sub">Paket saat ini</div>
            <div className="item-title" style={{ marginTop: 4 }}>
              {account.plan ? `${account.plan.name} · ${rupiah(account.plan.price)}/bulan` : 'Belum ada paket'}
            </div>
          </div>
          <span className={`badge ${badge.cls}`}>{badge.label}</span>
        </div>
        <p className="small muted" style={{ marginTop: 6, marginBottom: 6 }}>
          {account.message}
        </p>
        {account.plan && (
          <>
            <div className="progress">
              <div style={{ width: `${quotaPct}%` }} />
            </div>
            <div className="item-sub" style={{ marginTop: 6 }}>
              Kuota {account.quota_used}/{account.quota_limit} · berakhir {tanggal(account.plan_expires_at)}
            </div>
          </>
        )}
      </div>

      <div>
        <h3>Pilih paket</h3>
        <p className="small muted" style={{ marginTop: -4 }}>
          Harga ditambah kode unik Rp1–Rp200 saat invoice dibuat.
        </p>
        <div className="pricing-grid">
          {data.plans.map((p: any) => {
            const isCurrent = account.plan?.code === p.code;
            return (
              <div key={p.code} className={`price-card ${p.code === 'vip' ? 'featured' : ''}`}>
                {p.code === 'vip' && <span className="tag">Paling Banyak</span>}
                <h3 className="mb-0">{p.name}</h3>
                <div className="price">
                  {rupiah(p.price)} <span>/ bulan</span>
                </div>
                <ul>
                  <li>{Number(p.quota).toLocaleString('id-ID')} transaksi</li>
                  <li>{p.duration_days} hari</li>
                  {p.description && <li>{p.description}</li>}
                </ul>
                <button
                  type="button"
                  className={`btn btn-block ${p.code === 'vip' ? 'btn-primary' : 'btn-ghost'}`}
                  disabled={busy !== null || !data.admin_qris_ready}
                  onClick={() => checkout(p.code)}
                >
                  {busy === p.code ? 'Membuat invoice...' : isCurrent ? `Perpanjang ${p.name}` : `Pilih ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="section-row">
          <h3 className="mb-0">Invoice</h3>
        </div>
        {data.invoices.length === 0 ? (
          <div className="empty-box small muted">Belum ada invoice.</div>
        ) : (
          <div className="stack-sm">
            {data.invoices.map((inv: any) => {
              const b = statusBadge(inv.status);
              return (
                <div key={inv.id} className="item">
                  <div className="item-head">
                    <div>
                      <div className="item-title">Paket {inv.plan_name || inv.plan_code}</div>
                      <div className="item-sub">{tanggal(inv.created_at)}</div>
                    </div>
                    <span className={`badge ${b.cls}`}>{b.label}</span>
                  </div>
                  <div className="item-title">{rupiah(inv.amount)}</div>
                  {inv.unique_code > 0 && (
                    <div className="item-sub">
                      {rupiah(inv.base_amount ?? inv.amount)} + kode unik {rupiah(inv.unique_code)}
                    </div>
                  )}
                  {inv.status === 'paid' && inv.confirmed_by && (
                    <div className="item-sub">
                      {inv.confirmed_by === 'listener' ? 'Otomatis (listener)' : 'Dikonfirmasi admin'}
                    </div>
                  )}
                  <div className="actions">
                    <Link
                      href={`/invoice/${inv.id}`}
                      className={`btn btn-sm ${inv.status === 'pending' ? 'btn-primary' : 'btn-ghost'}`}
                    >
                      {inv.status === 'pending' ? 'Bayar' : 'Lihat'}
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
