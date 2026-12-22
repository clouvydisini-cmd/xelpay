'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage } from '@/lib/format';

export default function AdminListenerDownloadPage() {
  const [url, setUrl] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/listener-download');
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat link download.'));
      return;
    }
    setUrl(res.data.url || '');
    setSavedUrl(res.data.url || '');
    setError(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/admin/listener-download', { method: 'PUT', json: { url } });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal menyimpan link download.') });
      return;
    }
    setSavedUrl(res.data.url || '');
    setUrl(res.data.url || '');
    setMsg({ kind: 'ok', text: 'Link download disimpan.' });
  }

  return (
    <div className="stack">
      <div className="subpage-head">
        <Link href="/admin/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>Download App Listener</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      <div className="card">
        <p className="small muted">
          Isi link download APK app listener (misalnya link GitHub Releases atau hosting file). Link ini akan tampil di
          dashboard user pada halaman download.
        </p>
        <label className="field">
          <span>URL download APK</span>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/xelpay-listener.apk"
          />
        </label>
        {savedUrl && (
          <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
            Tersimpan: <a href={savedUrl} target="_blank" rel="noreferrer">{savedUrl}</a>
          </p>
        )}
        <button type="button" className="btn btn-primary" style={{ marginTop: 12 }} disabled={busy} onClick={save}>
          {busy ? 'Menyimpan...' : 'Simpan link'}
        </button>
      </div>
    </div>
  );
}
