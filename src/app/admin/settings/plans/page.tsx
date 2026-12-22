'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, errorMessage } from '@/lib/format';

interface PlanEdit {
  name: string;
  price: string;
  quota: string;
  duration_days: string;
  description: string;
  is_active: boolean;
}

export default function AdminPlansPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [planEdits, setPlanEdits] = useState<Record<string, PlanEdit>>({});

  const load = useCallback(async (syncInputs = true) => {
    const res = await apiFetch('/api/admin/overview');
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat paket.'));
      return;
    }
    setData(res.data);
    setError(null);
    if (syncInputs) {
      const edits: Record<string, PlanEdit> = {};
      for (const p of res.data.plans) {
        edits[p.code] = {
          name: p.name,
          price: String(p.price),
          quota: String(p.quota),
          duration_days: String(p.duration_days),
          description: p.description || '',
          is_active: Boolean(p.is_active),
        };
      }
      setPlanEdits(edits);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  async function savePlan(code: string) {
    const edit = planEdits[code];
    if (!edit) return;
    setMsg(null);
    setBusy(true);
    const res = await apiFetch(`/api/admin/plans/${code}`, {
      method: 'PUT',
      json: {
        name: edit.name,
        price: Number(edit.price),
        quota: Number(edit.quota),
        duration_days: Number(edit.duration_days),
        description: edit.description,
        is_active: edit.is_active,
      },
    });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal menyimpan paket.') });
      return;
    }
    setMsg({ kind: 'ok', text: `Paket ${code} disimpan.` });
    await load(false);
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
        <h1>Paket &amp; Harga</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      {data.plans.map((p: any) => {
        const edit = planEdits[p.code];
        if (!edit) return null;
        return (
          <div key={p.code} className="card">
            <div className="item-head" style={{ marginBottom: 10 }}>
              <h3 className="mb-0">Paket {p.code}</h3>
              <label className="small" style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={edit.is_active}
                  style={{ width: 'auto' }}
                  onChange={(e) =>
                    setPlanEdits((s) => ({ ...s, [p.code]: { ...s[p.code], is_active: e.target.checked } }))
                  }
                />
                Aktif dijual
              </label>
            </div>
            <label className="field">
              <span>Nama paket</span>
              <input
                type="text"
                value={edit.name}
                onChange={(e) => setPlanEdits((s) => ({ ...s, [p.code]: { ...s[p.code], name: e.target.value } }))}
              />
            </label>
            <label className="field">
              <span>Harga (Rp / periode)</span>
              <input
                type="number"
                min={1}
                value={edit.price}
                onChange={(e) => setPlanEdits((s) => ({ ...s, [p.code]: { ...s[p.code], price: e.target.value } }))}
              />
            </label>
            <div className="input-row">
              <label className="field" style={{ flex: '1 1 120px' }}>
                <span>Kuota transaksi</span>
                <input
                  type="number"
                  min={1}
                  value={edit.quota}
                  onChange={(e) => setPlanEdits((s) => ({ ...s, [p.code]: { ...s[p.code], quota: e.target.value } }))}
                />
              </label>
              <label className="field" style={{ flex: '1 1 120px' }}>
                <span>Durasi (hari)</span>
                <input
                  type="number"
                  min={1}
                  value={edit.duration_days}
                  onChange={(e) =>
                    setPlanEdits((s) => ({ ...s, [p.code]: { ...s[p.code], duration_days: e.target.value } }))
                  }
                />
              </label>
            </div>
            <label className="field">
              <span>Deskripsi singkat</span>
              <input
                type="text"
                value={edit.description}
                onChange={(e) =>
                  setPlanEdits((s) => ({ ...s, [p.code]: { ...s[p.code], description: e.target.value } }))
                }
              />
            </label>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => savePlan(p.code)}>
              Simpan paket
            </button>
          </div>
        );
      })}
    </div>
  );
}
