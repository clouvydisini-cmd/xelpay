import { Pool } from 'pg';
import { hashPassword, randomKey, randomToken } from './password';

const g = globalThis as unknown as { __xelpayPool?: Promise<Pool> };

function connectionString(): string | null {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    null
  );
}

function pgConfig() {
  const url = connectionString();
  if (url) {
    return { connectionString: url, ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false } };
  }
  return {
    host: process.env.PGHOST || process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.PGPORT || process.env.MYSQL_PORT || 5432),
    database: process.env.PGDATABASE || process.env.MYSQL_DATABASE || 'xelpay',
    user: process.env.PGUSER || process.env.MYSQL_USER || 'xelpay',
    password: process.env.PGPASSWORD || process.env.MYSQL_PASSWORD || '',
    ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
  };
}

function toPg(sql: string): string {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  for (const c of sql) {
    if (c === "'" && !inDouble) inSingle = !inSingle;
    else if (c === '"' && !inSingle) inDouble = !inDouble;
    if (c === '?' && !inSingle && !inDouble) {
      i += 1;
      out += `$${i}`;
    } else {
      out += c;
    }
  }
  return out;
}

const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS plans (
    code VARCHAR(30) PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    price INT NOT NULL,
    quota INT NOT NULL,
    duration_days INT NOT NULL DEFAULT 30,
    description VARCHAR(255) NULL,
    is_active SMALLINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0
  )`,

  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(120) NOT NULL,
    role TEXT NOT NULL DEFAULT 'merchant' CHECK (role IN ('merchant','admin')),
    status TEXT NOT NULL DEFAULT 'inactive' CHECK (status IN ('inactive','active','suspended')),
    plan_code VARCHAR(30) NULL,
    plan_started_at TIMESTAMPTZ NULL,
    plan_expires_at TIMESTAMPTZ NULL,
    qris_static TEXT NULL,
    payment_provider TEXT NOT NULL DEFAULT 'gopay' CHECK (payment_provider IN ('gopay','dana')),
    webhook_url VARCHAR(255) NULL,
    webhook_secret VARCHAR(80) NOT NULL,
    api_key VARCHAR(80) NOT NULL,
    listener_token VARCHAR(80) NOT NULL,
    markup_type TEXT NOT NULL DEFAULT 'percent' CHECK (markup_type IN ('percent','fixed')),
    markup_value NUMERIC(12,2) NOT NULL DEFAULT 0,
    expiry_minutes INT NOT NULL DEFAULT 15,
    created_at TIMESTAMPTZ NOT NULL,
    UNIQUE (api_key),
    UNIQUE (listener_token)
  )`,

  `CREATE TABLE IF NOT EXISTS payments (
    id VARCHAR(40) PRIMARY KEY,
    user_id INT NOT NULL,
    reference VARCHAR(64) NULL,
    description VARCHAR(200) NULL,
    base_amount BIGINT NULL,
    markup_amount BIGINT NOT NULL DEFAULT 0,
    unique_code INT NULL,
    amount BIGINT NOT NULL,
    qr_string TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','canceled')),
    paid_via VARCHAR(20) NULL,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    paid_at TIMESTAMPTZ NULL
  )`,

  `CREATE TABLE IF NOT EXISTS subscriptions (
    id VARCHAR(40) PRIMARY KEY,
    user_id INT NOT NULL,
    plan_code VARCHAR(30) NOT NULL,
    base_amount INT NULL,
    unique_code INT NULL,
    amount INT NOT NULL,
    qr_string TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','canceled')),
    confirmed_by VARCHAR(20) NULL,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    paid_at TIMESTAMPTZ NULL
  )`,

  `CREATE TABLE IF NOT EXISTS listener_events (
    id BIGSERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    raw_text TEXT NOT NULL,
    title VARCHAR(255) NULL,
    package_name VARCHAR(120) NULL,
    amount BIGINT NULL,
    matched_type VARCHAR(20) NULL,
    matched_id VARCHAR(40) NULL,
    created_at TIMESTAMPTZ NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR(80) PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS app_version (
    id BIGSERIAL PRIMARY KEY,
    version_code INT NOT NULL,
    version_name TEXT NOT NULL,
    apk_url TEXT NOT NULL,
    force_update BOOLEAN NOT NULL DEFAULT FALSE,
    changelog TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,

  `CREATE TABLE IF NOT EXISTS webhook_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    payment_id VARCHAR(40) NULL,
    event VARCHAR(40) NOT NULL,
    url VARCHAR(255) NOT NULL,
    status_code INT NULL,
    ok SMALLINT NOT NULL DEFAULT 0,
    error VARCHAR(255) NULL,
    created_at TIMESTAMPTZ NOT NULL
  )`,
];

const INDEXES: string[] = [
  'CREATE INDEX IF NOT EXISTS idx_pay_user ON payments (user_id, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_pay_status ON payments (status, expires_at)',
  'CREATE INDEX IF NOT EXISTS idx_pay_match ON payments (user_id, amount, status)',
  'CREATE INDEX IF NOT EXISTS idx_sub_user ON subscriptions (user_id, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_sub_match ON subscriptions (status, amount, expires_at)',
  'CREATE INDEX IF NOT EXISTS idx_ev_user ON listener_events (user_id, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_wh_user ON webhook_logs (user_id, created_at)',
];

async function addColumn(pool: Pool, sql: string) {
  try {
    await pool.query(sql);
  } catch {
    // Kolom sudah ada.
  }
}

async function migrate(pool: Pool) {
  for (const stmt of SCHEMA) {
    await pool.query(stmt);
  }
  for (const stmt of INDEXES) {
    await pool.query(stmt);
  }

  await addColumn(pool, "ALTER TABLE users ADD COLUMN IF NOT EXISTS payment_provider TEXT NOT NULL DEFAULT 'gopay'");
  await addColumn(pool, "ALTER TABLE users ADD COLUMN IF NOT EXISTS markup_type TEXT NOT NULL DEFAULT 'percent'");
  await addColumn(pool, "ALTER TABLE users ADD COLUMN IF NOT EXISTS markup_value NUMERIC(12,2) NOT NULL DEFAULT 0");
  await addColumn(pool, 'ALTER TABLE payments ADD COLUMN IF NOT EXISTS base_amount BIGINT');
  await addColumn(pool, 'ALTER TABLE payments ADD COLUMN IF NOT EXISTS markup_amount BIGINT NOT NULL DEFAULT 0');
  await addColumn(pool, 'ALTER TABLE payments ADD COLUMN IF NOT EXISTS unique_code INT');
  await addColumn(pool, 'ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS base_amount INT');
  await addColumn(pool, 'ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS unique_code INT');

  await pool.query('UPDATE payments SET base_amount = amount WHERE base_amount IS NULL');
  await pool.query('UPDATE subscriptions SET base_amount = amount WHERE base_amount IS NULL');

  // Samakan prefix kunci lama menjadi format xel.
  const { rows: keyRows } = await pool.query('SELECT id, api_key, listener_token, webhook_secret FROM users');
  for (const row of keyRows) {
    const sets: string[] = [];
    const params: unknown[] = [];
    if (!String(row.api_key).startsWith('xel_')) {
      sets.push('api_key = $' + (params.length + 1));
      params.push(randomKey('xel_', 18));
    }
    if (!String(row.listener_token).startsWith('XEL:')) {
      sets.push('listener_token = $' + (params.length + 1));
      params.push(randomToken());
    }
    if (!String(row.webhook_secret).startsWith('xel_')) {
      sets.push('webhook_secret = $' + (params.length + 1));
      params.push(randomKey('xel_whs_', 20));
    }
    if (sets.length > 0) {
      params.push(row.id);
      await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
    }
  }

  await pool.query(
    `INSERT INTO plans (code, name, price, quota, duration_days, description, is_active, sort_order) VALUES
      ('basic', 'Basic', 3000, 100, 30, 'Hingga 100 transaksi per bulan', 1, 1),
      ('vip', 'VIP', 10000, 1000, 30, 'Hingga 1.000 transaksi per bulan', 1, 2)
      ON CONFLICT (code) DO NOTHING`
  );

  const { rows: admins } = await pool.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (admins.length === 0) {
    const email = (process.env.ADMIN_EMAIL || 'admin@xelpay.local').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    await pool.query(
      `INSERT INTO users (email, password_hash, name, role, status, webhook_secret, api_key, listener_token, created_at)
       VALUES ($1, $2, 'Admin XelPay', 'admin', 'active', $3, $4, $5, $6)`,
      [email, hashPassword(password), randomKey('xel_whs_', 20), randomKey('xel_', 18), randomToken(), new Date()]
    );
    console.log(`[xelpay] Akun admin dibuat: ${email}`);
  }

  // Seed akun founder admin bila belum ada.
  const founderEmail = 'founder@xeltrhastudio.biz.id';
  const { rows: founderRows } = await pool.query('SELECT id FROM users WHERE email = $1', [founderEmail]);
  if (founderRows.length === 0) {
    await pool.query(
      `INSERT INTO users (email, password_hash, name, role, status, webhook_secret, api_key, listener_token, created_at)
       VALUES ($1, $2, 'Founder XelPay', 'admin', 'active', $3, $4, $5, $6)`,
      [founderEmail, hashPassword('UjxCKNScr6iC48bp'), randomKey('xel_whs_', 20), randomKey('xel_', 18), randomToken(), new Date()]
    );
    console.log(`[xelpay] Akun founder dibuat: ${founderEmail}`);
  }
}

async function createPool(): Promise<Pool> {
  const pool = new Pool({ ...pgConfig(), max: 5 });
  // Set timezone UTC per connection.
  pool.on('connect', (client: any) => {
    client.query("SET TIME ZONE 'UTC'").catch(() => {});
  });
  await migrate(pool);
  return pool;
}

export function getPool(): Promise<Pool> {
  if (!g.__xelpayPool) {
    g.__xelpayPool = createPool().catch((err) => {
      g.__xelpayPool = undefined;
      throw err;
    });
  }
  return g.__xelpayPool;
}

export async function db<T = any>(sql: string, params: unknown[] = []): Promise<T> {
  const pool = await getPool();
  const text = toPg(sql.replace(/<=>\s*\?/g, 'IS NOT DISTINCT FROM ?'));
  const result = await pool.query(text, params);
  const rows = result.rows as T;
  if (Array.isArray(rows)) {
    (rows as unknown as { rowCount?: number }).rowCount = result.rowCount ?? 0;
  }
  return rows;
}