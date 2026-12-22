'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, copyText, errorMessage, rupiah, tanggal } from '@/lib/format';

export default function AdminKeysPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/overview');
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

  async function copy(value: string, key: string) {
    if (await copyText(value)) {
      setCopied(key);
      setTimeout(() => setCopied((k) => (k === key ? null : k)), 1500);
    }
  }

  async function rotate(target: 'api_key' | 'listener_token', confirmText: string) {
    if (!window.confirm(confirmText)) return;
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/merchant/keys', { json: { target } });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal mengganti kunci.') });
      return;
    }
    setMsg({ kind: 'ok', text: target === 'api_key' ? 'API key admin diganti.' : 'Token listener admin diganti.' });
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
      <div className="subpage-head">
        <Link href="/admin/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>API Key &amp; Listener</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      <div className="card">
        <h3>API key admin</h3>
        <p className="small muted">
          Berawalan <code>xel_</code>. Bisa dipakai untuk membuat pembayaran lewat script, tanpa langganan atau kuota.
        </p>
        <div className="copy-row">
          <input readOnly value={data.admin.api_key} aria-label="API key admin" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(data.admin.api_key, 'api_key')}>
            {copied === 'api_key' ? 'Tersalin' : 'Salin'}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy}
            onClick={() => rotate('api_key', 'Ganti API key admin? Script yang memakai key lama tidak bisa dipakai lagi.')}
          >
            Ganti
          </button>
        </div>
      </div>

      <div className="card">
        <h3>Token listener admin</h3>
        <p className="small muted">
          Berawalan <code>XEL:</code>. Login app listener dengan akun admin supaya token terisi otomatis. Listener
          mencocokkan pembayaran admin dan invoice langganan.
        </p>
        <div className="copy-row">
          <input
            readOnly
            value={data.admin.listener_token}
            aria-label="Token listener admin"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => copy(data.admin.listener_token, 'listener_token')}
          >
            {copied === 'listener_token' ? 'Tersalin' : 'Salin'}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy}
            onClick={() => rotate('listener_token', 'Ganti token listener admin? App listener admin harus login ulang.')}
          >
            Ganti
          </button>
        </div>
      </div>

      <div>
        <div className="section-row">
          <h3 className="mb-0">Riwayat notifikasi admin</h3>
        </div>
        {data.listener_events.length === 0 ? (
          <div className="empty-box small muted">Belum ada notifikasi masuk.</div>
        ) : (
          <div className="stack-sm">
            {data.listener_events.map((ev: any) => (
              <div key={ev.id} className="item">
                <div className="item-head">
                  <div>
                    <div className="item-title">{ev.amount === null ? 'Tanpa nominal' : rupiah(ev.amount)}</div>
                    <div className="item-sub">{tanggal(ev.created_at)}</div>
                  </div>
                  {ev.matched_type ? (
                    <span className="badge ok">Tercocokkan</span>
                  ) : (
                    <span className="badge warn">Tidak cocok</span>
                  )}
                </div>
                {ev.title && <div className="item-sub">{ev.title}</div>}
                <div className="item-sub">{ev.raw_text}</div>
                {ev.matched_type && (
                  <div className="item-sub mono">
                    {ev.matched_type} · {ev.matched_id}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
