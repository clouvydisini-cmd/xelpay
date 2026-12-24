'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, copyText, errorMessage } from '@/lib/format';

export default function KeysPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/merchant/overview');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat kunci.'));
      return;
    }
    setData(res.data);
    setError(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function rotate(target: string, confirmText: string) {
    if (!window.confirm(confirmText)) return;
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/merchant/keys', { json: { target } });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal mengganti kunci.') });
      return;
    }
    setMsg({ kind: 'ok', text: 'Kunci diganti.' });
    await load();
  }

  async function copy(value: string, key: string) {
    if (await copyText(value)) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
    }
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
  const items = [
    {
      key: 'api_key',
      label: 'API key',
      hint: 'Dipakai di header X-API-Key untuk REST API.',
      value: settings.api_key,
      confirm: 'Ganti API key? Script yang memakai key lama tidak bisa dipakai lagi.',
    },
    {
      key: 'webhook_secret',
      label: 'Webhook secret',
      hint: 'Dipakai untuk memverifikasi tanda tangan X-Webhook-Signature.',
      value: settings.webhook_secret,
      confirm: 'Ganti webhook secret? Verifikasi webhook harus memakai secret baru.',
    },
  ];

  return (
    <div className="stack">
      <div className="subpage-head">
        <Link href="/dashboard/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>Kunci API</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      <div className="card">
        <h3>API key</h3>
        <p className="small muted">Berawalan <code>xel_</code>. Bisa dipakai di script lain untuk membuat pembayaran.</p>
        <div className="copy-row">
          <input readOnly value={settings.api_key} aria-label="API key" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(settings.api_key, 'api_key')}>
            {copiedKey === 'api_key' ? 'Tersalin' : 'Salin'}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy}
            onClick={() => rotate('api_key', items[0].confirm)}
          >
            Ganti
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
          Contoh: <code>curl -H &quot;X-API-Key: {settings.api_key.slice(0, 8)}...&quot;</code> ke{' '}
          <code>/api/v1/payments</code>.
        </p>
        <div className="actions" style={{ marginTop: 12 }}>
          <Link href="/docs" className="btn btn-ghost btn-sm">
            Buka Dokumentasi API
          </Link>
        </div>
      </div>

      <div className="card">
        <h3>Webhook secret</h3>
        <p className="small muted">
          Berawalan <code>xel_whs_</code>. Dipakai untuk memverifikasi tanda tangan <code>X-Webhook-Signature</code>.
        </p>
        <div className="copy-row">
          <input
            readOnly
            value={settings.webhook_secret}
            aria-label="Webhook secret"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => copy(settings.webhook_secret, 'webhook_secret')}
          >
            {copiedKey === 'webhook_secret' ? 'Tersalin' : 'Salin'}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy}
            onClick={() => rotate('webhook_secret', items[1].confirm)}
          >
            Ganti
          </button>
        </div>
      </div>
    </div>
  );
}
