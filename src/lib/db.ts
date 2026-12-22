import mysql from 'mysql2/promise';
import { hashPassword, randomKey, randomToken } from './password';

const g = globalThis as unknown as { __xelpayPool?: Promise<mysql.Pool> };

function dbConfig() {
  const database = process.env.MYSQL_DATABASE || 'xelpay';
  const base = {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'xelpay',
    password: process.env.MYSQL_PASSWORD ?? '',
    // Izinkan ambil kunci publik RSA untuk auth caching_sha2_password di MySQL 8 (koneksi lokal).
    allowPublicKeyRetrieval: true,
  };
  return { base, database };
}

const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS plans (
    code VARCHAR(30) PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    price INT NOT NULL,
    quota INT NOT NULL,
    duration_days INT NOT NULL DEFAULT 30,
    description VARCHAR(255) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(120) NOT NULL,
    role ENUM('merchant','admin') NOT NULL DEFAULT 'merchant',
    status ENUM('inactive','active','suspended') NOT NULL DEFAULT 'inactive',
    plan_code VARCHAR(30) NULL,
    plan_started_at DATETIME(3) NULL,
    plan_expires_at DATETIME(3) NULL,
    qris_static TEXT NULL,
    webhook_url VARCHAR(255) NULL,
    webhook_secret VARCHAR(80) NOT NULL,
    api_key VARCHAR(80) NOT NULL,
    listener_token VARCHAR(80) NOT NULL,
    markup_type ENUM('percent','fixed') NOT NULL DEFAULT 'percent',
    markup_value DECIMAL(12,2) NOT NULL DEFAULT 0,
    expiry_minutes INT NOT NULL DEFAULT 15,
    created_at DATETIME(3) NOT NULL,
    UNIQUE KEY uq_api_key (api_key),
    UNIQUE KEY uq_listener_token (listener_token)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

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
    status ENUM('pending','paid','expired','canceled') NOT NULL DEFAULT 'pending',
    paid_via VARCHAR(20) NULL,
    created_at DATETIME(3) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    paid_at DATETIME(3) NULL,
    KEY idx_pay_user (user_id, created_at),
    KEY idx_pay_status (status, expires_at),
    KEY idx_pay_match (user_id, amount, status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS subscriptions (
    id VARCHAR(40) PRIMARY KEY,
    user_id INT NOT NULL,
    plan_code VARCHAR(30) NOT NULL,
    base_amount INT NULL,
    unique_code INT NULL,
    amount INT NOT NULL,
    qr_string TEXT NOT NULL,
    status ENUM('pending','paid','expired','canceled') NOT NULL DEFAULT 'pending',
    confirmed_by VARCHAR(20) NULL,
    created_at DATETIME(3) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    paid_at DATETIME(3) NULL,
    KEY idx_sub_user (user_id, created_at),
    KEY idx_sub_match (status, amount, expires_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS listener_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    raw_text TEXT NOT NULL,
    title VARCHAR(255) NULL,
    package_name VARCHAR(120) NULL,
    amount BIGINT NULL,
    matched_type VARCHAR(20) NULL,
    matched_id VARCHAR(40) NULL,
    created_at DATETIME(3) NOT NULL,
    KEY idx_ev_user (user_id, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS webhook_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    payment_id VARCHAR(40) NULL,
    event VARCHAR(40) NOT NULL,
    url VARCHAR(255) NOT NULL,
    status_code INT NULL,
    ok TINYINT(1) NOT NULL DEFAULT 0,
    error VARCHAR(255) NULL,
    created_at DATETIME(3) NOT NULL,
    KEY idx_wh_user (user_id, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

async function addColumn(pool: mysql.Pool, sql: string) {
  try {
    await pool.query(sql);
  } catch {
    // Kolom sudah ada.
  }
}

async function migrate(pool: mysql.Pool) {
  for (const stmt of SCHEMA) {
    await pool.query(stmt);
  }

  // Pastikan kolom waktu user punya presisi milidetik (untuk pembandingan kuota yang akurat).
  try {
    await pool.query(
      'ALTER TABLE users MODIFY plan_started_at DATETIME(3) NULL, MODIFY plan_expires_at DATETIME(3) NULL, MODIFY created_at DATETIME(3) NOT NULL'
    );
  } catch {
    // Abaikan bila sudah sesuai.
  }

  // Kolom baru untuk database lama: markup, kode unik, nominal dasar.
  await addColumn(pool, "ALTER TABLE users ADD COLUMN markup_type ENUM('percent','fixed') NOT NULL DEFAULT 'percent'");
  await addColumn(pool, 'ALTER TABLE users ADD COLUMN markup_value DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumn(pool, 'ALTER TABLE payments ADD COLUMN base_amount BIGINT NULL');
  await addColumn(pool, 'ALTER TABLE payments ADD COLUMN markup_amount BIGINT NOT NULL DEFAULT 0');
  await addColumn(pool, 'ALTER TABLE payments ADD COLUMN unique_code INT NULL');
  await addColumn(pool, 'ALTER TABLE subscriptions ADD COLUMN base_amount INT NULL');
  await addColumn(pool, 'ALTER TABLE subscriptions ADD COLUMN unique_code INT NULL');
  await pool.query('UPDATE payments SET base_amount = amount WHERE base_amount IS NULL');
  await pool.query('UPDATE subscriptions SET base_amount = amount WHERE base_amount IS NULL');

  // Samakan prefix kunci lama menjadi format xel.
  const [keyRows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT id, api_key, listener_token, webhook_secret FROM users'
  );
  for (const row of keyRows) {
    const sets: string[] = [];
    const params: unknown[] = [];
    if (!String(row.api_key).startsWith('xel_')) {
      sets.push('api_key = ?');
      params.push(randomKey('xel_', 18));
    }
    if (!String(row.listener_token).startsWith('XEL:')) {
      sets.push('listener_token = ?');
      params.push(randomToken());
    }
    if (!String(row.webhook_secret).startsWith('xel_')) {
      sets.push('webhook_secret = ?');
      params.push(randomKey('xel_whs_', 20));
    }
    if (sets.length > 0) {
      params.push(row.id);
      await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
    }
  }

  await pool.query(
    `INSERT IGNORE INTO plans (code, name, price, quota, duration_days, description, is_active, sort_order) VALUES
      ('basic', 'Basic', 3000, 100, 30, 'Hingga 100 transaksi per bulan', 1, 1),
      ('vip', 'VIP', 10000, 1000, 30, 'Hingga 1.000 transaksi per bulan', 1, 2)`
  );

  const [admins] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
  );
  if (admins.length === 0) {
    const email = (process.env.ADMIN_EMAIL || 'admin@xelpay.local').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    await pool.query(
      `INSERT INTO users (email, password_hash, name, role, status, webhook_secret, api_key, listener_token, created_at)
       VALUES (?, ?, 'Admin XelPay', 'admin', 'active', ?, ?, ?, ?)`,
      [
        email,
        hashPassword(password),
        randomKey('xel_whs_', 20),
        randomKey('xel_', 18),
        randomToken(),
        new Date(),
      ]
    );
    console.log(`[xelpay] Akun admin dibuat: ${email}`);
  }
}

async function createPool(): Promise<mysql.Pool> {
  const { base, database } = dbConfig();
  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error('Nama database MySQL tidak valid (hanya huruf, angka, underscore).');
  }

  // Pastikan database ada. Bila user MySQL tidak boleh CREATE DATABASE, buat manual lalu abaikan error ini.
  try {
    const admin = await mysql.createConnection(base);
    await admin.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await admin.end();
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== 'ER_DBACCESS_DENIED_ERROR' && code !== 'ER_ACCESS_DENIED_ERROR') throw err;
  }

  const pool = mysql.createPool({
    ...base,
    database,
    waitForConnections: true,
    connectionLimit: 5,
    timezone: 'Z',
    charset: 'utf8mb4',
  });
  await migrate(pool);
  return pool;
}

export function getPool(): Promise<mysql.Pool> {
  if (!g.__xelpayPool) {
    g.__xelpayPool = createPool().catch((err) => {
      g.__xelpayPool = undefined;
      throw err;
    });
  }
  return g.__xelpayPool;
}

/** Jalankan query dan kembalikan baris hasil. */
export async function db<T = mysql.RowDataPacket[]>(sql: string, params: unknown[] = []): Promise<T> {
  const pool = await getPool();
  const [rows] = await pool.query(sql, params);
  return rows as T;
}
