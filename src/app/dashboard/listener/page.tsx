'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, copyText, errorMessage, rupiah, tanggal } from '@/lib/format';

export default function ListenerPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger' | 'sky'; text: string } | null>(null);
  const [origin, setOrigin] = useState('');
  const [testAmount, setTestAmount] = useState('1000');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/merchant/overview');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    if (!res.ok) {
      setError(errorMessage(res.data, 'Gagal memuat data.'));
      return;
    }
    setData(res.data);
    setError(null);
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  async function copyToken() {
    if (!data) return;
    setCopied(await copyText(data.settings.listener_token));
    setTimeout(() => setCopied(false), 1500);
  }

  async function rotateToken() {
    if (!window.confirm('Ganti token listener? App yang memakai token lama harus login ulang.')) return;
    setMsg(null);
    const res = await apiFetch('/api/merchant/keys', { json: { target: 'listener_token' } });
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal mengganti token.') });
      return;
    }
    setMsg({ kind: 'ok', text: 'Token diganti. Login ulang di app listener.' });
    load();
  }

  async function sendTest(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setMsg(null);
    const nominal = Number(testAmount);
    if (!Number.isInteger(nominal) || nominal < 1) {
      setMsg({ kind: 'danger', text: 'Nominal tes tidak valid.' });
      return;
    }
    setBusy(true);
    const isDana = data.settings.payment_provider === 'dana';
    const text = `Pembayaran QRIS diterima Rp${nominal.toLocaleString('id-ID')} dari pembeli (tes)`;
    const res = await apiFetch('/api/listener/notifications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${data.settings.listener_token}` },
      json: {
        amount: nominal,
        title: isDana ? 'DANA (tes)' : 'GoPay Merchant (tes)',
        text,
        package: isDana ? 'id.dana' : 'com.gojek.gopaymerchant',
      },
    });
    setBusy(false);
    if (!res.ok) {
      setMsg({ kind: 'danger', text: errorMessage(res.data, 'Gagal mengirim notifikasi tes.') });
      return;
    }
    if (res.data?.duplicate) {
      setMsg({ kind: 'sky', text: 'Notifikasi yang sama baru diproses. Tunggu 15 detik.' });
    } else if (res.data?.matched) {
      setMsg({ kind: 'ok', text: `Tercocokkan. Transaksi ${res.data.matched_id} ditandai lunas.` });
    } else {
      setMsg({ kind: 'sky', text: 'Tidak ada transaksi pending dengan nominal itu.' });
    }
    load();
  }

  if (!data) {
    return (
      <>
        {error && <div className="alert danger">{error}</div>}
        <div className="spinner" aria-label="Memuat" />
      </>
    );
  }

  const token = data.settings.listener_token;

  return (
    <div className="stack">
      <div className="subpage-head">
        <Link href="/dashboard/settings" className="back-link" aria-label="Kembali ke pengaturan">
          ←
        </Link>
        <h1>App Listener</h1>
      </div>

      {error && <div className="alert danger">{error}</div>}
      {msg && <div className={`alert ${msg.kind === 'ok' ? 'ok' : msg.kind === 'danger' ? 'danger' : 'sky'}`}>{msg.text}</div>}

      <div className="card">
        <h3>Token listener</h3>
        <div className="copy-row">
          <input readOnly value={token} aria-label="Token listener" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={copyToken}>
            {copied ? 'Tersalin' : 'Salin'}
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={rotateToken}>
            Ganti
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
          Berawalan <code>XEL:</code>. Jangan dibagikan.
        </p>
      </div>

      <div className="card">
        <h3>Cara memasang</h3>
        <ol className="plain-list small numbered">
          <li>
            Unduh APK dari halaman <Link href="/dashboard/download">Download App Listener</Link>, lalu pasang di HP yang
            terpasang GoPay Merchant atau DANA (sesuai pilihan di Pengaturan → QRIS &amp; Toko).
          </li>
          <li>
            Buka app, isi URL <code>{origin}</code>, lalu login dengan email dan kata sandi akun XelPay. Token terisi
            otomatis.
          </li>
          <li>
            Aktifkan akses notifikasi. Untuk GoPay Merchant, app membaca notifikasi yang mengandung kata pembayaran, qris,
            dan diterima. Untuk DANA, app membaca notifikasi dari package <code>id.dana</code>.
          </li>
        </ol>
      </div>

      <div className="card">
        <h3>Tes notifikasi</h3>
        <p className="small muted">
          Buat transaksi pending dulu, lalu kirim nominal yang sama. Server mencocokkan nominal persis (termasuk kode
          unik).
        </p>
        <form onSubmit={sendTest}>
          <label className="field">
            <span>Nominal notifikasi (Rp)</span>
            <input
              type="number"
              min={1}
              step={1}
              value={testAmount}
              onChange={(e) => setTestAmount(e.target.value)}
              required
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Mengirim...' : 'Kirim tes'}
          </button>
        </form>
      </div>

      <div>
        <div className="section-row">
          <h3 className="mb-0">Riwayat notifikasi</h3>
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
