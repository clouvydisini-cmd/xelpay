'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import QrisField from '@/components/QrisField';
import { apiFetch, errorMessage, rupiah } from '@/lib/format';

export default function QrisSettingsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [qris, setQris] = useState('');
  const [provider, setProvider] = useState<'gopay' | 'dana'>('gopay');
  const [previewAmount, setPreviewAmount] = useState('');
  const [preview, setPreview] = useState<any>(null);

  const load = useCallback(async (syncInputs = true) => {
    const res = await apiFetch('/api/merchant/overview');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat pengaturan.'));
      return;
    }
    setData(res.data);
    setError(null);
    if (syncInputs) {
      setQris(res.data.settings.qris_static || '');
      setProvider(res.data.settings.payment_provider === 'dana' ? 'dana' : 'gopay');
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  async function saveQris(value: string, okText: string) {
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/merchant/settings', { method: 'PUT', json: { qris_static: value } });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal menyimpan QRIS.') });
      return;
    }
    setMsg({ kind: 'ok', text: okText });
    setPreview(null);
    await load(false);
  }

  async function saveProvider() {
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/merchant/settings', { method: 'PUT', json: { payment_provider: provider } });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal menyimpan penyedia pembayaran.') });
      return;
    }
    setMsg({
      kind: 'ok',
      text: `Penyedia disimpan: ${provider === 'dana' ? 'DANA' : 'GoPay Merchant'}. Buka app listener agar pilihan ini tersinkron.`,
    });
    await load(false);
  }

  async function handlePreview() {
    setMsg(null);
    const nominal = Number(previewAmount);
    if (!Number.isInteger(nominal) || nominal < 1) {
      setMsg({ kind: 'danger', text: 'Isi nominal preview dengan benar.' });
      return;
    }
    setBusy(true);
    const res = await apiFetch('/api/merchant/qris/preview', { json: { amount: nominal } });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal membuat preview QR.') });
      return;
    }
    setPreview(res.data);
  }

  if (!data) {
    return (
      <>
        {error && <div className="alert danger">{error}</div>}
        <div className="spinner" aria-label="Memuat" />
      </>
    );
  }

  const info = data.qris_info?.info;

  return (
    <div className="stack">
      <div className="subpage-head">
        <Link href="/dashboard/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>QRIS &amp; Toko</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      <div className="card">
        <h3>Penyedia pembayaran</h3>
        <p className="small muted">
          Pilih aplikasi yang menerima pembayaran QRIS Anda. App listener hanya membaca notifikasi dari aplikasi yang
          dipilih.
        </p>
        <div className="input-row">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value === 'dana' ? 'dana' : 'gopay')}
            aria-label="Penyedia pembayaran"
            style={{ flex: '1 1 160px' }}
          >
            <option value="gopay">GoPay Merchant</option>
            <option value="dana">DANA</option>
          </select>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={saveProvider}>
            Simpan
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
          GoPay Merchant: notifikasi dibaca dari isi teks (package disembunyikan). DANA: notifikasi dibaca dari package{' '}
          <code>id.dana</code>.
        </p>
      </div>

      <div className="card">
        <h3>QRIS statis GoPay Merchant / DANA</h3>
        <p className="small muted">
          Tempel teks payload QRIS atau unggah foto QR. Data merchant tidak diubah; XelPay hanya menambah nominal dan
          menghitung ulang CRC.
        </p>
        <QrisField value={qris} onChange={setQris} />
        {info && data.qris_info?.ok && (
          <div className="alert ok" style={{ marginTop: 12 }}>
            <strong>{info.merchant_name}</strong>
            {info.merchant_city ? `, ${info.merchant_city}` : ''} · CRC benar
          </div>
        )}
        {data.qris_info && !data.qris_info.ok && (
          <div className="alert warn" style={{ marginTop: 12 }}>
            {(data.qris_info.errors || []).join(' ')}
          </div>
        )}
        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => saveQris(qris, 'QRIS disimpan.')}>
            {busy ? 'Menyimpan...' : 'Simpan QRIS'}
          </button>
          {data.settings.qris_static && (
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => {
                setQris('');
                saveQris('', 'QRIS dihapus.');
              }}
            >
              Hapus
            </button>
          )}
        </div>
      </div>

      {data.settings.qris_static && (
        <div className="card">
          <h3>Preview QR dinamis</h3>
          <p className="small muted mb-0">Lihat QR dengan markup dan kode unik. Tidak disimpan sebagai transaksi.</p>
          <div className="input-row" style={{ marginTop: 10 }}>
            <input
              type="number"
              min={1}
              step={1}
              value={previewAmount}
              onChange={(e) => setPreviewAmount(e.target.value)}
              placeholder="Nominal, misalnya 50000"
            />
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={handlePreview}>
              Preview
            </button>
          </div>
          {preview && (
            <div className="center" style={{ marginTop: 14 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.qr_data_url} alt="Preview QRIS dinamis" className="qr-preview" />
              <div className="item-title">{rupiah(preview.amount)}</div>
              <div className="item-sub">
                {rupiah(preview.base_amount)}
                {preview.markup_amount > 0 ? ` + markup ${rupiah(preview.markup_amount)}` : ''} + kode unik{' '}
                {rupiah(preview.unique_code)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
