'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import PaymentItem from '@/components/PaymentItem';
import { accountStateBadge, apiFetch, copyText, errorMessage, rupiah, tanggal } from '@/lib/format';

export default function DashboardPage() {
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
      load(false);
      return;
    }
    setCreated(res.data);
    setCopied(false);
    setAmount('');
    setDescription('');
    setFormMsg({ kind: 'ok', text: 'QRIS dinamis dibuat.' });
    load(false);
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

  const account = data.account;
  const stats = data.stats;
  const settings = data.settings;
  const stateBadge = accountStateBadge(account.state);
  const quotaPct =
    account.quota_limit > 0 ? Math.min(100, Math.round((account.quota_used / account.quota_limit) * 100)) : 0;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Beranda</h1>
          <p className="small muted mb-0">Halo, {account.name}</p>
        </div>
      </div>

      {account.state !== 'active' && (
        <div className={`alert ${account.state === 'suspended' ? 'danger' : 'warn'}`}>
          <strong>{account.message}</strong>{' '}
          {account.state !== 'suspended' && <Link href="/dashboard/billing">Pilih paket</Link>}
        </div>
      )}
      {account.state === 'active' && account.quota_used >= account.quota_limit && (
        <div className="alert warn">
          <strong>{account.message}</strong> <Link href="/dashboard/billing">Upgrade paket</Link>
        </div>
      )}
      {error && <div className="alert danger">{error}</div>}

      <div className="card">
        <div className="item-head">
          <div>
            <div className="item-sub">Status layanan</div>
            <div style={{ marginTop: 4 }}>
              <span className={`badge ${stateBadge.cls}`}>{stateBadge.label}</span>{' '}
              {account.plan && <span className="small">{account.plan.name}</span>}
            </div>
            <div className="item-sub" style={{ marginTop: 4 }}>
              {account.plan ? `Berakhir ${tanggal(account.plan_expires_at)}` : 'Belum ada paket'}
            </div>
          </div>
          <div className="actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => load(true)}>
              Muat Ulang
            </button>
            <Link href="/dashboard/billing" className="btn btn-ghost btn-sm">
              Kelola
            </Link>
          </div>
        </div>
        <div className="progress">
          <div style={{ width: `${quotaPct}%` }} />
        </div>
        <div className="item-sub" style={{ marginTop: 6 }}>
          Kuota {account.quota_used}/{account.quota_limit} · sisa {account.remaining}
        </div>
      </div>

      <div className="card">
        <h3>Buat transaksi</h3>
        {!settings.qris_static && (
          <div className="alert warn" style={{ marginBottom: 12 }}>
            QRIS belum diatur. <Link href="/dashboard/settings/qris">Isi QRIS GoPay / DANA</Link> dulu.
          </div>
        )}
        {formMsg && (
          <div
            className={`alert ${formMsg.kind === 'ok' ? 'ok' : formMsg.kind === 'danger' ? 'danger' : 'sky'}`}
            style={{ marginBottom: 12 }}
          >
            {formMsg.text}
          </div>
        )}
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
          <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
            Markup{Number(settings.markup_value) > 0 ? ` (${settings.markup_type === 'fixed' ? rupiah(settings.markup_value) : `${settings.markup_value}%`})` : ''}{' '}
            dan kode unik Rp1–Rp200 ditambahkan otomatis.
          </p>
        </form>

        {created && (
          <div className="created-box">
            <div className="center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/pay/${created.id}/qr.svg`} alt="QRIS dinamis" className="qr-preview" />
            </div>
            <div className="center">
              <div className="item-title" style={{ fontSize: '1.25rem' }}>{rupiah(created.amount)}</div>
              <div className="item-sub">
                {rupiah(created.base_amount)}
                {created.markup_amount > 0 ? ` + markup ${rupiah(created.markup_amount)}` : ''} + kode unik{' '}
                {rupiah(created.unique_code)}
              </div>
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

      <div>
        <div className="section-row">
          <h3 className="mb-0">Transaksi terbaru</h3>
          <Link href="/dashboard/transactions" className="small">
            Lihat semua
          </Link>
        </div>
        {actionError && <div className="alert danger" style={{ marginBottom: 10 }}>{actionError}</div>}
        {data.payments.length === 0 ? (
          <div className="empty-box small muted">Belum ada transaksi.</div>
        ) : (
          <div className="stack-sm">
            {data.payments.slice(0, 5).map((p: any) => (
              <PaymentItem key={p.id} payment={p} onPaid={handlePaid} onCancel={handleCancel} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
