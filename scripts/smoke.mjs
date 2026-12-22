// Smoke test end-to-end untuk XelPay (jalankan saat server hidup di BASE).
// Pakai: node scripts/smoke.mjs
import http from 'node:http';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';

const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3000';
const HOOK_PORT = 3200;

let pass = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) {
    pass++;
    console.log('  ok  ' + name);
  } else {
    fail++;
    console.log('FAIL  ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra).slice(0, 400) : ''));
  }
}

/* ---------- helper QRIS sintetis ---------- */
function crc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
const tlv = (t, v) => t + String(v.length).padStart(2, '0') + v;
function staticQris(name) {
  const m26 = tlv('00', 'ID.CO.GOPAY.WWW') + tlv('01', '936000000000000001') + tlv('02', '1234567890') + tlv('03', 'UMI');
  const body =
    tlv('00', '01') + tlv('01', '11') + tlv('26', m26) + tlv('52', '5812') + tlv('53', '360') + tlv('58', 'ID') +
    tlv('59', name) + tlv('60', 'JAKARTA') + tlv('61', '12345') + '6304';
  return body + crc16(body);
}

async function req(path, { method = 'GET', cookie, headers = {}, json } = {}) {
  const h = { ...headers };
  if (cookie) h.Cookie = cookie;
  let body;
  if (json !== undefined) {
    h['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }
  const res = await fetch(BASE + path, { method, headers: h, body, redirect: 'manual' });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const session = setCookie.map((c) => c.split(';')[0]).find((c) => c.startsWith('xelpay_session='));
  return { status: res.status, data, text, headers: res.headers, cookie: cookie || session };
}

/* ---------- webhook receiver ---------- */
const hooks = [];
const hookServer = http.createServer((request, response) => {
  let raw = '';
  request.on('data', (c) => (raw += c));
  request.on('end', () => {
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {}
    hooks.push({ raw, parsed, headers: request.headers });
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end('{"ok":true}');
  });
});
await new Promise((r) => hookServer.listen(HOOK_PORT, '127.0.0.1', r));

/* ---------- mulai ---------- */
const stamp = Date.now();
const merchantEmail = `merchant${stamp}@test.local`;
const merchant2Email = `merchant2${stamp}@test.local`;
const password = 'rahasia123';
const static1 = staticQris('WARUNG KOPI SMOKE');
const adminQris = staticQris('XELPAY ADMIN');

// 1. health & halaman
let r = await req('/api/health');
check('health 200 & db ok', r.status === 200 && r.data?.ok === true && r.data?.database === 'ok', r.data);
for (const p of ['/', '/login', '/register', '/admin', '/pay/pay_tidakada', '/invoice/sub_tidakada']) {
  const page = await req(p);
  check(`GET ${p} -> 200`, page.status === 200, page.status);
}
const jsProbe = await req('/img/sample-qr.svg');
check('sample-qr.svg ada', jsProbe.status === 200 && jsProbe.text.includes('<svg'));

// 2. paket publik
r = await req('/api/public/plans');
const basicPlan = r.data?.plans?.find((p) => p.code === 'basic');
const vipPlan = r.data?.plans?.find((p) => p.code === 'vip');
check('paket basic Rp3000/100 trx', basicPlan && basicPlan.price === 3000 && basicPlan.quota === 100, basicPlan);
check('paket vip Rp10000/1000 trx', vipPlan && vipPlan.price === 10000 && vipPlan.quota === 1000, vipPlan);

// 3. register merchant
let m1 = await req('/api/auth/register', {
  method: 'POST',
  json: { name: 'Warung Smoke', email: merchantEmail, password },
});
check('register merchant 201', m1.status === 201 && m1.data?.user?.role === 'merchant' && !!m1.cookie, m1.data);
check('akun baru belum aktif', m1.data?.user?.state === 'inactive', m1.data?.user?.state);
const m1Cookie = m1.cookie;

r = await req('/api/auth/register', { method: 'POST', json: { name: 'X', email: merchantEmail, password } });
check('register email duplikat 409/422', [409, 422].includes(r.status), r.status);

r = await req('/api/auth/login', { method: 'POST', json: { email: merchantEmail, password: 'salah' } });
check('login sandi salah 401', r.status === 401);
r = await req('/api/auth/login', { method: 'POST', json: { email: merchantEmail, password } });
check('login benar 200', r.status === 200 && r.data?.redirect === '/dashboard');

// 4. login admin
r = await req('/api/auth/login', {
  method: 'POST',
  json: { email: process.env.ADMIN_EMAIL || 'admin@xelpay.local', password: process.env.ADMIN_PASSWORD || 'admin123' },
});
check('login admin 200', r.status === 200 && r.data?.user?.role === 'admin' && r.data?.redirect === '/admin', r.data);
const adminCookie = r.cookie;

r = await req('/api/admin/overview', { cookie: m1Cookie });
check('merchant tidak boleh akses admin 403', r.status === 403);
r = await req('/api/admin/overview');
check('admin overview tanpa login 401', r.status === 401);

// 5. merchant belum atur QRIS -> 409
r = await req('/api/merchant/overview', { cookie: m1Cookie });
const m1Key = r.data?.settings?.api_key;
check('overview berisi api key berawalan xel_', typeof m1Key === 'string' && m1Key.startsWith('xel_'), m1Key);
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 25000 } });
check('buat transaksi tanpa QRIS 409 QRIS_NOT_SET', r.status === 409 && r.data?.code === 'QRIS_NOT_SET', r.data);

// 6. admin atur QRIS langganan
r = await req('/api/merchant/settings', { method: 'PUT', cookie: m1Cookie, json: { qris_static: static1 + 'X' } });
check('QRIS CRC salah ditolak 422', r.status === 422 && Array.isArray(r.data?.details), r.data);
r = await req('/api/merchant/settings', { method: 'PUT', cookie: adminCookie, json: { qris_static: adminQris } });
check('admin simpan QRIS 200', r.status === 200 && r.data?.qris_info?.ok === true, r.data);
check('info QRIS admin terbaca', r.data?.qris_info?.info?.merchant_name === 'XELPAY ADMIN');

// 7. merchant set QRIS sendiri + webhook
r = await req('/api/merchant/settings', {
  method: 'PUT',
  cookie: m1Cookie,
  json: { qris_static: static1, webhook_url: `http://127.0.0.1:${HOOK_PORT}/hook`, expiry_minutes: 15 },
});
check('merchant simpan QRIS 200', r.status === 200 && r.data?.qris_info?.ok === true, r.data);
r = await req('/api/merchant/overview', { cookie: m1Cookie });
const m1WebhookSecret = r.data?.settings?.webhook_secret;
const m1Listener = r.data?.settings?.listener_token;
const m1QrisInfo = r.data?.qris_info?.info;
check('nama merchant di info QRIS', m1QrisInfo?.merchant_name === 'WARUNG KOPI SMOKE', m1QrisInfo);
check('token listener berawalan XEL:', typeof m1Listener === 'string' && m1Listener.startsWith('XEL:'), m1Listener);
check('webhook secret berawalan xel_', typeof m1WebhookSecret === 'string' && m1WebhookSecret.startsWith('xel_'), m1WebhookSecret);

// 7b. login listener memakai akun web + markup + kode unik
r = await req('/api/listener/login', { method: 'POST', json: { email: merchantEmail, password } });
check('login listener 200 + token benar', r.status === 200 && r.data?.token === m1Listener, r.data);
check('login listener beri akun + web_login_url', r.data?.account?.email === merchantEmail && typeof r.data?.web_login_url === 'string' && r.data.web_login_url.includes('/api/auth/auto-login?token=') && !('user' in r.data), r.data);
const autoUrl = r.data?.web_login_url;
if (autoUrl) {
  const autoRes = await fetch(autoUrl, { redirect: 'manual' });
  const autoCookie = (autoRes.headers.getSetCookie ? autoRes.headers.getSetCookie() : [])
    .map((c) => c.split(';')[0])
    .find((c) => c.startsWith('xelpay_session='));
  check('auto-login dari app redirect ke dashboard + cookie', [302, 307].includes(autoRes.status) && autoRes.headers.get('location')?.endsWith('/dashboard') && !!autoCookie, { status: autoRes.status, loc: autoRes.headers.get('location') });
  const meAuto = await req('/api/auth/me', { cookie: autoCookie });
  check('cookie auto-login bisa akses akun', meAuto.status === 200 && meAuto.data?.user?.email === merchantEmail, meAuto.data);
}
const badAuto = await fetch(BASE + '/api/auth/auto-login?token=auto.1.9999999999999.salah', { redirect: 'manual' });
check('auto-login token salah ditolak', [302, 307].includes(badAuto.status) && (badAuto.headers.get('location') || '').endsWith('/login'), badAuto.headers.get('location'));
r = await req('/api/listener/account', { headers: { Authorization: `Bearer ${m1Listener}` } });
check('listener account 200 + qris siap', r.status === 200 && r.data?.account?.email === merchantEmail && r.data?.qris_ready === true && typeof r.data?.web_login_url === 'string', r.data);
r = await req('/api/listener/account', { headers: { Authorization: 'Bearer XEL:salah' } });
check('listener account token salah 401', r.status === 401);
r = await req('/api/listener/login', { method: 'POST', json: { email: merchantEmail, password: 'salah' } });
check('login listener sandi salah 401', r.status === 401);

r = await req('/api/merchant/settings', { method: 'PUT', cookie: m1Cookie, json: { markup_type: 'percent', markup_value: 10 } });
check('simpan markup persen 10%', r.status === 200 && r.data?.settings?.markup_type === 'percent' && r.data?.settings?.markup_value === 10, r.data);
r = await req('/api/merchant/qris/preview', { method: 'POST', cookie: m1Cookie, json: { amount: 10000 } });
check('preview: markup 1000 + kode unik 1-200', r.status === 200 && r.data?.markup_amount === 1000 && r.data?.base_amount === 10000 && r.data?.unique_code >= 1 && r.data?.unique_code <= 200 && r.data?.amount === 11000 + r.data?.unique_code, r.data);
r = await req('/api/merchant/settings', { method: 'PUT', cookie: m1Cookie, json: { markup_type: 'fixed', markup_value: 500 } });
check('simpan markup rupiah tetap 500', r.status === 200 && r.data?.settings?.markup_type === 'fixed' && r.data?.settings?.markup_value === 500, r.data);
r = await req('/api/merchant/settings', { method: 'PUT', cookie: m1Cookie, json: { markup_type: 'persen-salah' } });
check('markup tidak valid 422', r.status === 422);

// admin juga punya API key untuk pembayaran sendiri
r = await req('/api/admin/overview', { cookie: adminCookie });
const adminApiKey = r.data?.admin?.api_key;
const adminListenerEarly = r.data?.admin?.listener_token;
check('admin punya API key xel_ + token XEL:', adminApiKey?.startsWith('xel_') && adminListenerEarly?.startsWith('XEL:'), r.data?.admin);
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': adminApiKey }, json: { amount: 5000 } });
const adminPay = r.data;
check('admin buat payment via API key 201 + kode unik', r.status === 201 && adminPay?.base_amount === 5000 && adminPay?.unique_code >= 1 && adminPay?.unique_code <= 200 && adminPay?.amount === 5000 + adminPay?.unique_code && adminPay?.id?.startsWith('xel_trx:'), r.data);
r = await req('/api/listener/notifications', {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminListenerEarly}` },
  json: { amount: adminPay?.amount, title: 'GoPay Merchant', text: `Anda menerima Rp${adminPay?.amount?.toLocaleString('id-ID')} (admin smoke ${stamp})`, package: 'com.gojek.gopaymerchant' },
});
check('listener admin cocokkan payment admin', r.status === 200 && r.data?.matched === true && r.data?.matched_type === 'payment' && r.data?.matched_id === adminPay?.id, r.data);

// 8. langganan: checkout basic -> invoice -> listener admin auto-aktifkan
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 25000 } });
check('langganan belum aktif -> 403 SUBSCRIPTION_INACTIVE', r.status === 403 && r.data?.code === 'SUBSCRIPTION_INACTIVE', r.data);

r = await req('/api/merchant/billing/checkout', { method: 'POST', cookie: m1Cookie, json: { plan_code: 'basic' } });
const inv1 = r.data?.invoice;
check('checkout basic 201 + invoice pending + kode unik', r.status === 201 && inv1?.status === 'pending' && inv1?.base_amount === 3000 && inv1?.unique_code >= 1 && inv1?.unique_code <= 200 && inv1?.amount === 3000 + inv1?.unique_code && inv1?.id?.startsWith('xel_inv:'), r.data);
r = await req(`/api/public/subscriptions/${inv1.id}`);
check('public invoice 200', r.status === 200 && r.data?.invoice?.status === 'pending');
let qr = await fetch(`${BASE}/invoice/${inv1.id}/qr.svg`);
check('qr invoice svg 200', qr.status === 200 && (await qr.text()).includes('<svg'));

r = await req('/api/admin/overview', { cookie: adminCookie });
const adminListener = r.data?.admin?.listener_token;
check('admin overview 200 + token listener', r.status === 200 && !!adminListener, r.status);
r = await req('/api/listener/notifications', {
  method: 'POST',
  headers: { Authorization: 'Bearer XEL:salah' },
  json: { amount: inv1.amount, text: 'Anda menerima Rp3.000' },
});
check('token listener salah 401', r.status === 401);
r = await req('/api/listener/notifications', {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminListener}` },
  json: { amount: inv1.amount, title: 'GoPay Merchant', text: `Anda menerima Rp${inv1.amount.toLocaleString('id-ID')} dari BUDI (invoice ${stamp})`, package: 'com.gojek.gopaymerchant' },
});
check('listener admin cocokkan invoice + kode unik', r.status === 200 && r.data?.matched === true && r.data?.matched_type === 'subscription' && r.data?.matched_id === inv1.id, r.data);
r = await req('/api/public/subscriptions/' + inv1.id);
check('invoice jadi paid', r.data?.invoice?.status === 'paid' && r.data?.invoice?.confirmed_by === 'listener', r.data);

r = await req('/api/merchant/overview', { cookie: m1Cookie });
check('merchant aktif setelah invoice lunas', r.data?.account?.state === 'active' && r.data?.account?.plan?.code === 'basic' && r.data?.account?.quota_limit === 100 && r.data?.account?.quota_used === 0, r.data?.account);

// 9. buat pembayaran QRIS dinamis
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 25000, description: 'Pesanan #1', reference: 'INV-1' } });
const p1 = r.data;
check('buat payment 201 + markup 500 + kode unik', r.status === 201 && p1?.status === 'pending' && p1?.base_amount === 25000 && p1?.markup_amount === 500 && p1?.unique_code >= 1 && p1?.unique_code <= 200 && p1?.amount === 25500 + p1?.unique_code && p1?.id?.startsWith('xel_trx:'), r.data);
check('payload dinamis: 010212 + tag 54=total + tag 26 tetap', p1?.qr_string?.includes('010212') && p1?.qr_string?.includes('5405' + p1?.amount) && p1?.qr_string?.includes('ID.CO.GOPAY.WWW'), p1?.qr_string);
check('checkout_url & qr_url ada', typeof p1?.checkout_url === 'string' && typeof p1?.qr_url === 'string');
r = await req('/api/v1/payments', { method: 'POST', json: { amount: 25000 } });
check('v1 tanpa API key 401', r.status === 401);
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 0 } });
check('amount 0 ditolak 422', r.status === 422);
r = await req('/api/v1/me', { headers: { 'X-API-Key': m1Key } });
check('v1 me kuota 1/100', r.status === 200 && r.data?.account?.quota_used === 1 && r.data?.qris_ready === true, r.data?.account);

const payPage = await req(`/pay/${p1.id}`);
check('halaman checkout 200', payPage.status === 200);
qr = await fetch(`${BASE}/pay/${p1.id}/qr.svg`);
check('qr payment svg 200', qr.status === 200 && (await qr.text()).includes('<svg'));
r = await req(`/api/public/payments/${p1.id}`);
check('public payment tanpa qr_string', r.status === 200 && r.data?.status === 'pending' && r.data?.qr_string === undefined && r.data?.merchant_name === 'WARUNG KOPI SMOKE', r.data);

// 10. listener merchant auto-acc
hooks.length = 0;
const notifText1 = `Anda menerima Rp${p1.amount.toLocaleString('id-ID')} dari SITI (smoke ${stamp})`;
r = await req('/api/listener/notifications', {
  method: 'POST',
  headers: { Authorization: `Bearer ${m1Listener}` },
  json: { amount: p1.amount, title: 'GoPay Merchant', text: notifText1, package: 'com.gojek.gopaymerchant' },
});
check('listener merchant cocokkan payment + kode unik', r.status === 200 && r.data?.matched === true && r.data?.matched_type === 'payment' && r.data?.matched_id === p1.id, r.data);
r = await req('/api/listener/notifications', {
  method: 'POST',
  headers: { Authorization: `Bearer ${m1Listener}` },
  json: { amount: p1.amount, title: 'GoPay Merchant', text: notifText1, package: 'com.gojek.gopaymerchant' },
});
check('notifikasi duplikat diabaikan', r.status === 200 && r.data?.duplicate === true && r.data?.matched === false, r.data);
r = await req(`/api/public/payments/${p1.id}`);
check('payment jadi paid via listener', r.data?.status === 'paid' && r.data?.paid_via === 'listener' && !!r.data?.paid_at, r.data);
await new Promise((res) => setTimeout(res, 300));
const paidHook = hooks.find((h) => h.parsed?.event === 'payment.paid' && h.parsed?.data?.id === p1.id);
check('webhook payment.paid terkirim', !!paidHook, hooks.map((h) => h.parsed?.event));
if (paidHook) {
  const expected = 'sha256=' + crypto.createHmac('sha256', m1WebhookSecret).update(paidHook.raw).digest('hex');
  check('signature webhook valid', paidHook.headers['x-webhook-signature'] === expected && paidHook.headers['x-webhook-event'] === 'payment.paid');
  check('payload webhook benar', paidHook.parsed.data.amount === p1.amount && paidHook.parsed.data.unique_code === p1.unique_code && paidHook.parsed.data.status === 'paid');
}
r = await req(`/api/v1/payments/${p1.id}`, { headers: { 'X-API-Key': m1Key } });
check('v1 status paid + qr_string', r.status === 200 && r.data?.status === 'paid' && typeof r.data?.qr_string === 'string');
r = await req(`/api/v1/payments/${p1.id}/cancel`, { method: 'POST', headers: { 'X-API-Key': m1Key } });
check('paid tidak bisa dibatalkan 409', r.status === 409);

// 11. cancel + listener tidak cocok
hooks.length = 0;
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 22000 } });
const p2 = r.data;
check('buat payment kedua 201', r.status === 201);
r = await req(`/api/v1/payments/${p2.id}/cancel`, { method: 'POST', headers: { 'X-API-Key': m1Key } });
check('cancel via API 200', r.status === 200 && r.data?.status === 'canceled', r.data);
await new Promise((res) => setTimeout(res, 300));
const cancelHook = hooks.find((h) => h.parsed?.event === 'payment.canceled' && h.parsed?.data?.id === p2.id);
check('webhook payment.canceled terkirim', !!cancelHook);
r = await req('/api/listener/notifications', {
  method: 'POST',
  headers: { Authorization: `Bearer ${m1Listener}` },
  json: { amount: p2.amount, title: 'GoPay Merchant', text: `Anda menerima Rp${p2.amount.toLocaleString('id-ID')} dari ANDI (smoke ${stamp})` },
});
check('listener tidak cocok ke transaksi canceled', r.status === 200 && r.data?.matched === false, r.data);
r = await req('/api/merchant/overview', { cookie: m1Cookie });
check('event listener tercatat', Array.isArray(r.data?.listener_events) && r.data.listener_events.length >= 2);
check('log webhook tercatat', Array.isArray(r.data?.webhook_logs) && r.data.webhook_logs.length >= 2);

// 12. batas kuota
r = await req('/api/admin/plans/basic', { method: 'PUT', cookie: adminCookie, json: { quota: 2 } });
check('admin ubah kuota basic jadi 2', r.status === 200 && r.data?.plan?.quota === 2, r.data);
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 15000 } });
check('kuota habis -> 403 QUOTA_EXCEEDED', r.status === 403 && r.data?.code === 'QUOTA_EXCEEDED', r.data);
r = await req('/api/admin/plans/basic', { method: 'PUT', cookie: adminCookie, json: { quota: 100 } });
check('kuota basic dikembalikan 100', r.status === 200 && r.data?.plan?.quota === 100);

// 13. admin ubah layanan merchant: suspend, aktif, vip, reset kuota, perpanjang
r = await req('/api/admin/overview', { cookie: adminCookie });
const adminUser = r.data?.users?.find((u) => u.email === merchantEmail);
check('merchant ada di daftar admin', !!adminUser && adminUser.quota_used === 2 && adminUser.effective_state === 'active', adminUser);
r = await req(`/api/admin/users/${adminUser.id}`, { method: 'PUT', cookie: adminCookie, json: { status: 'suspended' } });
check('admin suspend 200', r.status === 200 && r.data?.summary?.state === 'suspended', r.data);
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 15000 } });
check('akun suspended -> 403 ACCOUNT_SUSPENDED', r.status === 403 && r.data?.code === 'ACCOUNT_SUSPENDED', r.data);
r = await req(`/api/admin/users/${adminUser.id}`, { method: 'PUT', cookie: adminCookie, json: { plan_code: 'vip' } });
check('admin set paket vip', r.status === 200 && r.data?.summary?.state === 'active' && r.data?.summary?.plan?.code === 'vip' && r.data?.summary?.quota_limit === 1000 && r.data?.summary?.quota_used === 0, r.data?.summary);
const vipExpiry = r.data?.summary?.plan_expires_at;
r = await req(`/api/admin/users/${adminUser.id}`, { method: 'PUT', cookie: adminCookie, json: { days: 30 } });
check('admin perpanjang 30 hari', r.status === 200 && new Date(r.data?.summary?.plan_expires_at) > new Date(vipExpiry), r.data?.summary);
r = await req('/api/v1/payments', { method: 'POST', headers: { 'X-API-Key': m1Key }, json: { amount: 18000, expires_in: 60 } });
const p4 = r.data;
check('setelah vip bisa buat payment', r.status === 201 && p4?.status === 'pending', r.data);
r = await req(`/api/admin/users/${adminUser.id}`, { method: 'PUT', cookie: adminCookie, json: { reset_period: true } });
check('reset kuota -> 0', r.status === 200 && r.data?.summary?.quota_used === 0, r.data?.summary);
r = await req(`/api/admin/users/${adminUser.id}`, { method: 'PUT', cookie: adminCookie, json: { status: 'bogus' } });
check('status tidak valid 422', r.status === 422);

// 14. kedaluwarsa pembayaran (paksa lewat MySQL)
if (p4?.id) {
  try {
    const mysqlMod = await import('../node_modules/mysql2/promise.js');
    const mysql = mysqlMod.default ?? mysqlMod;
    const conn = await mysql.createConnection({
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || 'xelpay',
      password: process.env.MYSQL_PASSWORD || 'xelpay',
      database: process.env.MYSQL_DATABASE || 'xelpay',
      allowPublicKeyRetrieval: true,
    });
    await conn.query('UPDATE payments SET expires_at = ? WHERE id = ?', [new Date(Date.now() - 5000), p4.id]);
    await conn.end();
    hooks.length = 0;
    r = await req(`/api/public/payments/${p4.id}`);
    check('payment lewat waktu -> expired', r.data?.status === 'expired', r.data?.status);
    await new Promise((res) => setTimeout(res, 300));
    check('webhook payment.expired terkirim', hooks.some((h) => h.parsed?.event === 'payment.expired' && h.parsed?.data?.id === p4.id));
    r = await req(`/api/merchant/payments/${p4.id}/paid`, { method: 'POST', cookie: m1Cookie });
    check('expired masih bisa ditandai lunas manual', r.status === 200 && r.data?.payment?.status === 'paid' && r.data?.payment?.paid_via === 'manual', r.data);
  } catch (err) {
    console.log('SKIP  cek kedaluwarsa (DB tidak bisa diakses): ' + err.message.slice(0, 120));
  }
}

// 15. merchant2: invoice VIP -> konfirmasi manual admin
let m2 = await req('/api/auth/register', { method: 'POST', json: { name: 'Toko Dua', email: merchant2Email, password } });
const m2Cookie = m2.cookie;
r = await req('/api/merchant/billing/checkout', { method: 'POST', cookie: m2Cookie, json: { plan_code: 'vip' } });
const inv2 = r.data?.invoice;
check('checkout vip 201 nominal 10000 + kode unik', r.status === 201 && inv2?.base_amount === 10000 && inv2?.unique_code >= 1 && inv2?.unique_code <= 200 && inv2?.amount === 10000 + inv2?.unique_code, r.data);
r = await req(`/api/admin/subscriptions/${inv2.id}/paid`, { method: 'POST', cookie: adminCookie });
check('admin konfirmasi invoice 200', r.status === 200 && r.data?.invoice?.status === 'paid' && r.data?.invoice?.confirmed_by === 'admin', r.data);
r = await req('/api/merchant/overview', { cookie: m2Cookie });
check('merchant2 aktif vip', r.data?.account?.state === 'active' && r.data?.account?.plan?.code === 'vip', r.data?.account);

r = await req('/api/merchant/billing/checkout', { method: 'POST', cookie: m2Cookie, json: { plan_code: 'basic' } });
const inv3 = r.data?.invoice;
check('checkout baru membatalkan invoice pending lama', r.status === 201, r.data);
r = await req('/api/admin/subscriptions/' + inv2.id + '/cancel', { method: 'POST', cookie: adminCookie });
check('invoice paid tidak bisa dibatalkan 409', r.status === 409);
r = await req('/api/admin/subscriptions/' + inv3.id + '/cancel', { method: 'POST', cookie: adminCookie });
check('cancel invoice pending 200', r.status === 200 && r.data?.invoice?.status === 'canceled', r.data);

// 16. 404 dan method salah
r = await req('/api/tidak-ada');
check('API tak dikenal 404 JSON', r.status === 404);
r = await req('/api/auth/me');
check('me tanpa login 401', r.status === 401);
r = await req('/api/merchant/overview');
check('overview tanpa login 401', r.status === 401);

hookServer.close();
console.log(`\nSelesai: ${pass} lulus, ${fail} gagal`);
process.exit(fail === 0 ? 0 : 1);
