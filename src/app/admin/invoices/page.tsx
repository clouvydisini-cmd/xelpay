'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage, rupiah, statusBadge, tanggal } from '@/lib/format';

export default function AdminInvoicesPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/overview');
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat invoice.'));
      return;
    }
    setData(res.data);
    setError(null);
  }, []);

  useEffect(() => {
    load();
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

  async function cancelInvoice(id: string) {
    if (!window.confirm('Batalkan invoice ini?')) return;
    setMsg(null);
    setBusy(true);
    const res = await apiFetch(`/api/admin/subscriptions/${id}/cancel`, { method: 'POST' });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal membatalkan invoice.') });
      return;
    }
    setMsg({ kind: 'ok', text: `Invoice ${id} dibatalkan.` });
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

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Invoice</h1>
          <p className="small muted mb-0">Konfirmasi manual setelah dana masuk ke GoPay Anda.</p>
        </div>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      {data.invoices.length === 0 ? (
        <div className="empty-box small muted">Belum ada invoice langganan.</div>
      ) : (
        <div className="stack-sm">
          {data.invoices.map((inv: any) => {
            const b = statusBadge(inv.status);
            const canAct = inv.status === 'pending' || inv.status === 'expired';
            return (
              <div key={inv.id} className="item">
                <div className="item-head">
                  <div>
                    <div className="item-title">{rupiah(inv.amount)}</div>
                    <div className="item-sub">
                      {inv.user_name} · {inv.email}
                    </div>
                    <div className="item-sub">
                      Paket {inv.plan_name || inv.plan_code} · {tanggal(inv.created_at)}
                    </div>
                  </div>
                  <span className={`badge ${b.cls}`}>{b.label}</span>
                </div>
                {inv.unique_code > 0 && (
                  <div className="item-sub">
                    {rupiah(inv.base_amount ?? inv.amount)} + kode unik {rupiah(inv.unique_code)}
                  </div>
                )}
                <div className="item-sub mono">{inv.id}</div>
                {inv.status === 'paid' && inv.confirmed_by && (
                  <div className="item-sub">
                    {inv.confirmed_by === 'listener' ? 'Otomatis (listener)' : 'Dikonfirmasi admin'}
                  </div>
                )}
                <div className="actions">
                  {canAct && (
                    <>
                      <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => confirmInvoice(inv.id)}>
                        Konfirmasi lunas
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => cancelInvoice(inv.id)}>
                        Batalkan
                      </button>
                    </>
                  )}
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
  );
}
