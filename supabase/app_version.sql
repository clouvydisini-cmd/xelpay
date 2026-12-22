-- Tabel versi APK untuk auto-update aplikasi listener XelPay.
-- Jalankan di Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS app_version (
  id BIGSERIAL PRIMARY KEY,
  version_code INT NOT NULL,
  version_name TEXT NOT NULL,
  apk_url TEXT NOT NULL,
  force_update BOOLEAN NOT NULL DEFAULT FALSE,
  changelog TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_version_latest ON app_version (version_code DESC);

-- Supabase Storage: buat bucket "apk" dan set public.
INSERT INTO storage.buckets (id, name, public)
VALUES ('apk', 'apk', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

-- Baca publik (anon) boleh SELECT, tulis hanya lewat service role / SQL Editor.
ALTER TABLE app_version ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS app_version_read_public ON app_version;
CREATE POLICY app_version_read_public ON app_version
  FOR SELECT USING (TRUE);

-- Contoh insert versi baru (naikkan version_code setiap rilis):
INSERT INTO app_version (version_code, version_name, apk_url, force_update, changelog)
VALUES (
  2,
  '1.1.0',
  'https://uuogqnvfxzxrtvkytshe.supabase.co/storage/v1/object/public/apk/xelpay-listener-1.1.0.apk',
  FALSE,
  '- Tambah fitur auto-update
  - Perbaikan bug notifikasi'
);

-- Contoh rilis wajib update (tidak bisa di-skip):
-- INSERT INTO app_version (version_code, version_name, apk_url, force_update, changelog)
-- VALUES (3, '1.2.0', 'https://.../apk/xelpay-listener-1.2.0.apk', TRUE, 'Perbaikan keamanan penting');

-- Ambil versi terbaru:
-- SELECT version_code, version_name, apk_url, force_update, changelog
-- FROM app_version ORDER BY version_code DESC, id DESC LIMIT 1;
