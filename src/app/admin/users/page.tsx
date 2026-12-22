'use client';

import { useCallback, useEffect, useState } from 'react';
import { accountStateBadge, apiFetch, errorMessage, tanggal } from '@/lib/format';

export default function AdminUsersPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [userPlans, setUserPlans] = useState<Record<number, string>>({});

  const load = useCallback(async (syncPlans = false) => {
    const res = await apiFetch('/api/admin/overview');
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat merchant.'));
      return;
    }
    setData(res.data);
    setError(null);
    if (syncPlans) {
      const plans: Record<number, string> = {};
      for (const u of res.data.users) plans[u.id] = u.plan_code || '';
      setUserPlans(plans);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  async function userAction(userId: number, payload: Record<string, unknown>, okText: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setMsg(null);
    setBusy(true);
    const res = await apiFetch(`/api/admin/users/${userId}`, { method: 'PUT', json: payload });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal mengubah layanan pengguna.') });
      return;
    }
    setMsg({ kind: 'ok', text: okText });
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

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Merchant</h1>
          <p className="small muted mb-0">Atur paket, masa aktif, dan status layanan.</p>
        </div>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : 'danger'}`}>{msg.text}</div>}

      {data.users.length === 0 ? (
        <div className="empty-box small muted">Belum ada merchant.</div>
      ) : (
        <div className="stack-sm">
          {data.users.map((u: any) => {
            const b = accountStateBadge(u.effective_state);
            const chosen = userPlans[u.id] ?? '';
            return (
              <div key={u.id} className="item">
                <div className="item-head">
                  <div>
                    <div className="item-title">{u.name}</div>
                    <div className="item-sub">{u.email}</div>
                  </div>
                  <span className={`badge ${b.cls}`}>{b.label}</span>
                </div>
                <div className="item-sub">
                  {u.plan_name || 'Tanpa paket'} · kuota {u.quota_used}/{u.quota_limit}
                </div>
                <div className="item-sub">Berakhir {tanggal(u.plan_expires_at)}</div>

                <div className="input-row" style={{ marginTop: 4 }}>
                  <select
                    aria-label={`Paket untuk ${u.email}`}
                    value={chosen}
                    onChange={(e) => setUserPlans((s) => ({ ...s, [u.id]: e.target.value }))}
                    style={{ flex: '1 1 120px' }}
                  >
                    <option value="">— paket —</option>
                    {data.plans.map((p: any) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busy || !chosen}
                    onClick={() => userAction(u.id, { plan_code: chosen }, `Paket ${chosen} diaktifkan untuk ${u.email}.`)}
                  >
                    Set paket
                  </button>
                </div>
                <div className="actions">
                  {u.plan_code && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busy}
                      onClick={() => userAction(u.id, { days: 30 }, `Masa aktif ${u.email} ditambah 30 hari.`)}
                    >
                      +30 hari
                    </button>
                  )}
                  {u.plan_code && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busy}
                      onClick={() => userAction(u.id, { reset_period: true }, `Kuota ${u.email} direset.`)}
                    >
                      Reset kuota
                    </button>
                  )}
                  {u.status === 'suspended' ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busy}
                      onClick={() => userAction(u.id, { status: 'active' }, `Layanan ${u.email} diaktifkan kembali.`)}
                    >
                      Aktifkan
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busy}
                      onClick={() =>
                        userAction(u.id, { status: 'suspended' }, `Layanan ${u.email} dinonaktifkan.`, `Nonaktifkan layanan ${u.email}?`)
                      }
                    >
                      Nonaktifkan
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
