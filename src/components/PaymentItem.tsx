'use client';

import { rupiah, statusBadge, tanggal } from '@/lib/format';

interface Props {
  payment: any;
  onPaid?: (id: string) => void;
  onCancel?: (id: string) => void;
}

/** Satu transaksi dalam daftar gaya kartu (ramah layar HP). */
export default function PaymentItem({ payment: p, onPaid, onCancel }: Props) {
  const badge = statusBadge(p.status);
  const canAct = p.status === 'pending' || p.status === 'expired';
  return (
    <div className="item">
      <div className="item-head">
        <div>
          <div className="item-title">{rupiah(p.amount)}</div>
          <div className="item-sub">
            {tanggal(p.created_at)}
            {p.description ? ` · ${p.description}` : ''}
          </div>
        </div>
        <span className={`badge ${badge.cls}`}>{badge.label}</span>
      </div>
      <div className="item-sub mono">{p.id}</div>
      {p.paid_via === 'listener' && p.status === 'paid' && <div className="item-sub">Lunas otomatis (listener)</div>}
      <div className="actions">
        {canAct && onPaid && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onPaid(p.id)}>
            Tandai lunas
          </button>
        )}
        {canAct && onCancel && (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => onCancel(p.id)}>
            Batalkan
          </button>
        )}
        <a className="btn btn-ghost btn-sm" href={`/pay/${p.id}`} target="_blank" rel="noreferrer">
          Halaman bayar
        </a>
      </div>
    </div>
  );
}
