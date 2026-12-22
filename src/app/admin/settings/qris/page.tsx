'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import QrisField from '@/components/QrisField';
import { apiFetch, errorMessage } from '@/lib/format';

export default function AdminQrisPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [qris, setQris] = useState('');

  const load = useCallback(async (syncInputs = true) => {
    const res = await apiFetch('/api/admin/overview');
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat data admin.'));
      return;
    }
    setData(res.data);
    setError(null);
    if (syncInputs) setQris(res.data.admin.qris_static || '');
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  async function save() {
    setMsg(null);
    setBusy(true);
    const res = await apiFetch('/api/merchant/settings', { method: 'PUT', json: { qris_static: qris } });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal menyimpan QRIS admin.') });
      return;
    }
    setMsg({ kind: 'ok', text: 'QRIS admin disimpan.' });
    await load(true);
  }

  if (!data) {
    return (
      <>
        {error && <div className="alert danger">{error}</div>}
        <div className="spinner" aria-label="Memuat" />
      </>
    );
  }

  const info = data.admin.qris_info?.info;

  return (
    <div className="stack">
      <div className="subpage-head">
        <Link href="/admin/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>QRIS Admin</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      <div className="card">
        <p className="small muted">
          QRIS statis GoPay milik admin. Invoice langganan merchant memakai QRIS dinamis dengan nominal = harga paket +
          kode unik, mengarah ke QRIS ini.
        </p>
        <QrisField value={qris} onChange={setQris} />
        {info && data.admin.qris_info?.ok && (
          <div className="alert ok" style={{ marginTop: 12 }}>
            <strong>{info.merchant_name}</strong>
            {info.merchant_city ? `, ${info.merchant_city}` : ''} · CRC benar
          </div>
        )}
        {data.admin.qris_info && !data.admin.qris_info.ok && (
          <div className="alert warn" style={{ marginTop: 12 }}>
            {(data.admin.qris_info.errors || []).join(' ')}
          </div>
        )}
        <button type="button" className="btn btn-primary" style={{ marginTop: 12 }} disabled={busy} onClick={save}>
          {busy ? 'Menyimpan...' : 'Simpan QRIS'}
        </button>
      </div>
    </div>
  );
}
