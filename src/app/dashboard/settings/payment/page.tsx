'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage, rupiah, tanggal } from '@/lib/format';

export default function PaymentSettingsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [expiry, setExpiry] = useState('15');
  const [markupType, setMarkupType] = useState<'percent' | 'fixed'>('percent');
  const [markupValue, setMarkupValue] = useState('0');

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
      setWebhookUrl(res.data.settings.webhook_url || '');
      setExpiry(String(res.data.settings.expiry_minutes || 15));
      setMarkupType(res.data.settings.markup_type === 'fixed' ? 'fixed' : 'percent');
      setMarkupValue(String(res.data.settings.markup_value ?? 0));
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  async function save(payload: Record<string, unknown>, okText: string) {
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/merchant/settings', { method: 'PUT', json: payload });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal menyimpan pengaturan.') });
      return;
    }
    setMsg({ kind: 'ok', text: okText });
    await load(false);
  }

  async function sendTestWebhook() {
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/merchant/webhook/test', { method: 'POST' });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal mengirim webhook percobaan.') });
      return;
    }
    if (res.data.ok) {
      setMsg({ kind: 'ok', text: 'Webhook percobaan terkirim. Cek log di bawah.' });
    } else {
      setMsg({
        kind: 'danger',
        text: `Webhook gagal: ${res.data.error || 'server tujuan menolak'}${res.data.status_code ? ` (HTTP ${res.data.status_code})` : ''}`,
      });
    }
    await load(false);
  }

  async function saveMarkup() {
    const value = Number(markupValue);
    if (!Number.isFinite(value) || value < 0) {
      setMsg({ kind: 'danger', text: 'Markup harus angka 0 atau lebih.' });
      return;
    }
    await save(
      { markup_type: markupType, markup_value: value },
      markupType === 'percent' ? `Markup ${value}% disimpan.` : `Markup ${rupiah(value)} disimpan.`
    );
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
      <div className="subpage-head">
        <Link href="/dashboard/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>Pembayaran &amp; Webhook</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      <div className="card">
        <h3>Markup</h3>
        <p className="small muted">Ditambahkan ke setiap transaksi Anda. Kode unik Rp1–Rp200 tetap ditambahkan setelahnya.</p>
        <div className="input-row">
          <select
            value={markupType}
            onChange={(e) => setMarkupType(e.target.value === 'fixed' ? 'fixed' : 'percent')}
            aria-label="Jenis markup"
            style={{ flex: '1 1 130px' }}
          >
            <option value="percent">Persen (%)</option>
            <option value="fixed">Rupiah tetap (Rp)</option>
          </select>
          <input
            type="number"
            min={0}
            step={markupType === 'percent' ? '0.01' : '1'}
            max={markupType === 'percent' ? 100 : undefined}
            value={markupValue}
            onChange={(e) => setMarkupValue(e.target.value)}
            aria-label="Nilai markup"
            style={{ flex: '1 1 140px' }}
          />
        </div>
        <button type="button" className="btn btn-primary" style={{ marginTop: 10 }} disabled={busy} onClick={saveMarkup}>
          Simpan markup
        </button>
      </div>

      <div className="card">
        <h3>Masa berlaku transaksi</h3>
        <p className="small muted">Lama QR pembayaran berlaku sebelum kedaluwarsa.</p>
        <div className="input-row">
          <input
            type="number"
            min={1}
            max={1440}
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
            aria-label="Masa berlaku dalam menit"
            style={{ flex: '1 1 120px' }}
          />
          <span className="small muted">menit</span>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          style={{ marginTop: 10 }}
          disabled={busy}
          onClick={() => save({ expiry_minutes: Number(expiry) }, 'Masa berlaku disimpan.')}
        >
          Simpan
        </button>
      </div>

      <div className="card">
        <h3>URL webhook</h3>
        <p className="small muted">XelPay mengirim POST JSON ke URL ini saat status pembayaran berubah.</p>
        <label className="field">
          <span>URL webhook (http/https)</span>
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://toko-anda.com/webhook/xelpay"
          />
        </label>
        <div className="input-row" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => save({ webhook_url: webhookUrl }, 'URL webhook disimpan.')}
          >
            Simpan webhook
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || !webhookUrl}
            onClick={sendTestWebhook}
          >
            Kirim tes webhook
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Event yang dikirim: <code>payment.paid</code>, <code>payment.expired</code>, <code>payment.canceled</code>, dan{' '}
          <code>webhook.test</code> dari tombol tes. Lihat <Link href="/docs#webhook">dokumentasi webhook</Link>.
        </p>

        <div className="section-row" style={{ marginTop: 18 }}>
          <h3 className="mb-0">Log webhook</h3>
        </div>
        {data.webhook_logs.length === 0 ? (
          <div className="empty-box small muted" style={{ marginTop: 8 }}>
            Belum ada webhook terkirim.
          </div>
        ) : (
          <div className="stack-sm" style={{ marginTop: 8 }}>
            {data.webhook_logs.map((w: any) => (
              <div key={w.id} className="item">
                <div className="item-head">
                  <div>
                    <div className="item-title mono" style={{ fontSize: '0.82rem' }}>{w.event}</div>
                    <div className="item-sub">{tanggal(w.created_at)}</div>
                  </div>
                  <span className={`badge ${w.ok ? 'ok' : 'danger'}`}>{w.ok ? 'Terkirim' : 'Gagal'}</span>
                </div>
                <div className="item-sub mono">{w.url}</div>
                {w.error && <div className="item-sub">{w.error}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
