'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import PaymentItem from '@/components/PaymentItem';
import { accountStateBadge, apiFetch, copyText, errorMessage, rupiah, tanggal } from '@/lib/format';

export default function AdminPaymentsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [formMsg, setFormMsg] = useState<{ kind: 'ok' | 'danger' | 'info'; text: string } | null>(null);
  const [created, setCreated] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (showError = false) => {
    const res = await apiFetch('/api/merchant/overview');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!res.ok) {
      if (showError) setError(errorMessage(res.data, 'Gagal memuat data.'));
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

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormMsg(null);
    setActionError(null);
    const nominal = Number(amount);
    if (!Number.isInteger(nominal) || nominal < 1) {
      setFormMsg({ kind: 'danger', text: 'Nominal harus bilangan bulat rupiah minimal 1.' });
      return;
    }
    setBusy(true);
    const res = await apiFetch('/api/merchant/payments', {
      method: 'POST',
      json: { amount: nominal, description: description.trim() || undefined },
    });
    setBusy(false);
    if (!res.ok) {
      setFormMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal membuat transaksi.') });
      await load(false);
      return;
    }
    setCreated(res.data);
    setCopied(false);
    setAmount('');
    setDescription('');
    setFormMsg({ kind: 'ok', text: 'QRIS dinamis dibuat.' });
    await load(false);
  }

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

  async function handleCopy(text: string) {
    setCopied(await copyText(text));
  }

  if (!data) {
    return (
      <>
        {error && <div className="alert danger">{error}</div>}
        <div className="spinner" aria-label="Memuat" />
      </>
    );
  }

  const settings = data.settings;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>QRIS</h1>
          <p className="small muted mb-0">Buat dan lihat QRIS yang sudah dibuat.</p>
        </div>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {!settings.qris_static && (
        <div className="alert warn">
          QRIS belum diatur. <Link href="/admin/settings/qris">Isi QRIS GoPay</Link> dulu.
        </div>
      )}
      {formMsg && (
        <div className={`alert ${formMsg.kind === 'ok' ? 'ok' : formMsg.kind === 'danger' ? 'danger' : 'sky'}`}>
          {formMsg.text}
        </div>
      )}

      <div className="card">
        <h3>Buat QRIS</h3>
        <form onSubmit={handleCreate}>
          <label className="field">
            <span>Nominal (Rp)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="25000"
              required
            />
          </label>
          <label className="field">
            <span>Keterangan (opsional)</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Pesanan #1024"
              maxLength={200}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy || !settings.qris_static}>
            {busy ? 'Memproses...' : 'Buat QRIS'}
          </button>
        </form>

        {created && (
          <div className="created-box" style={{ marginTop: 14 }}>
            <div className="center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/pay/${created.id}/qr.svg`} alt="QRIS dinamis" className="qr-preview" />
            </div>
            <div className="center">
              <div className="item-title" style={{ fontSize: '1.25rem' }}>{rupiah(created.amount)}</div>
              <div className="item-sub mono">{created.id}</div>
            </div>
            <div className="actions" style={{ justifyContent: 'center', marginTop: 10 }}>
              <a className="btn btn-primary btn-sm" href={`/pay/${created.id}`} target="_blank" rel="noreferrer">
                Halaman bayar
              </a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleCopy(created.checkout_url)}>
                {copied ? 'Tersalin' : 'Salin link'}
              </button>
            </div>
          </div>
        )}
      </div>

      {actionError && <div className="alert danger">{actionError}</div>}

      <div>
        <h3>QRIS tercatat</h3>
        {data.payments.length === 0 ? (
          <div className="empty-box small muted">Belum ada QRIS.</div>
        ) : (
          <div className="stack-sm">
            {data.payments.map((p: any) => (
              <PaymentItem key={p.id} payment={p} onPaid={handlePaid} onCancel={handleCancel} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}