export interface PlanRow {
  code: string;
  name: string;
  price: number;
  quota: number;
  duration_days: number;
  description: string | null;
  is_active: number | boolean;
  sort_order: number;
}

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: 'merchant' | 'admin';
  status: 'inactive' | 'active' | 'suspended';
  plan_code: string | null;
  plan_started_at: Date | null;
  plan_expires_at: Date | null;
  qris_static: string | null;
  payment_provider: 'gopay' | 'dana';
  webhook_url: string | null;
  webhook_secret: string;
  api_key: string;
  listener_token: string;
  markup_type: 'percent' | 'fixed';
  markup_value: number | string;
  expiry_minutes: number;
  created_at: Date;
}

export type PaymentStatus = 'pending' | 'paid' | 'expired' | 'canceled';

export interface PaymentRow {
  id: string;
  user_id: number;
  reference: string | null;
  description: string | null;
  base_amount: number | null;
  markup_amount: number | null;
  unique_code: number | null;
  amount: number;
  qr_string: string;
  status: PaymentStatus;
  paid_via: string | null;
  created_at: Date;
  expires_at: Date;
  paid_at: Date | null;
}

export interface SubscriptionRow {
  id: string;
  user_id: number;
  plan_code: string;
  base_amount: number | null;
  unique_code: number | null;
  amount: number;
  qr_string: string;
  status: PaymentStatus;
  confirmed_by: string | null;
  created_at: Date;
  expires_at: Date;
  paid_at: Date | null;
  plan_name?: string | null;
}

export interface ListenerEventRow {
  id: number;
  user_id: number;
  raw_text: string;
  title: string | null;
  package_name: string | null;
  amount: number | null;
  matched_type: string | null;
  matched_id: string | null;
  created_at: Date;
}

export interface WebhookLogRow {
  id: number;
  user_id: number;
  payment_id: string | null;
  event: string;
  url: string;
  status_code: number | null;
  ok: number | boolean;
  error: string | null;
  created_at: Date;
}

export function iso(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  const dt = d instanceof Date ? d : new Date(d);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

export function publicPayment(p: PaymentRow) {
  return {
    id: p.id,
    reference: p.reference,
    description: p.description,
    base_amount: Number(p.base_amount ?? p.amount),
    markup_amount: Number(p.markup_amount ?? 0),
    unique_code: Number(p.unique_code ?? 0),
    amount: Number(p.amount),
    status: p.status,
    paid_via: p.paid_via,
    created_at: iso(p.created_at),
    expires_at: iso(p.expires_at),
    paid_at: iso(p.paid_at),
  };
}

export function apiPayment(p: PaymentRow, origin: string) {
  return {
    ...publicPayment(p),
    qr_string: p.qr_string,
    qr_url: `${origin}/pay/${p.id}/qr.svg`,
    checkout_url: `${origin}/pay/${p.id}`,
  };
}

export function publicSubscription(s: SubscriptionRow) {
  return {
    id: s.id,
    plan_code: s.plan_code,
    plan_name: s.plan_name ?? null,
    base_amount: Number(s.base_amount ?? s.amount),
    unique_code: Number(s.unique_code ?? 0),
    amount: Number(s.amount),
    status: s.status,
    confirmed_by: s.confirmed_by,
    created_at: iso(s.created_at),
    expires_at: iso(s.expires_at),
    paid_at: iso(s.paid_at),
  };
}
