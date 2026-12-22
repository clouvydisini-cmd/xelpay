'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, copyText, errorMessage, rupiah } from '@/lib/format';

export default function CreateQrisPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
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
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormMsg(null);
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
      return;
    }
    setCreated(res.data);
    setCopied(false);
    setAmount('');
    setDescription('');
    setFormMsg({ kind: 'ok', text: 'QRIS dinamis dibuat.' });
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
      <div className="subpage-head">
        <Link href="/dashboard" className="back-link" aria-label="Kembali">
          ←
        </Link>
        <h1>Buat QRIS</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {!settings.qris_static && (
        <div className="alert warn">
          QRIS belum diatur. <Link href="/dashboard/settings/qris">Isi QRIS GoPay</Link> dulu.
        </div>
      )}
      {formMsg && (
        <div className={`alert ${formMsg.kind === 'ok' ? 'ok' : formMsg.kind === 'danger' ? 'danger' : 'sky'}`}>
          {formMsg.text}
        </div>
      )}

      <div className="card">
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
          <div className="created-box" style={{ marginTop: 14 }}>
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
    </div>
  );
}