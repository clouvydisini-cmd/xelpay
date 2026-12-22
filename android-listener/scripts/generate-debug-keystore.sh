#!/usr/bin/env bash
# Buat debug.keystore yang sama untuk lokal dan GitHub Actions.
# Biasanya tidak perlu dijalankan: workflow GitHub Actions membuat file ini
# otomatis di build pertama lalu commit ke repo.
set -euo pipefail

KS_FILE="$(cd "$(dirname "$0")/.." && pwd)/app/debug.keystore"

if [ -f "$KS_FILE" ]; then
  echo "Sudah ada: $KS_FILE"
  exit 0
fi

keytool -genkeypair -v \
  -keystore "$KS_FILE" \
  -storepass android \
  -keypass android \
  -alias androiddebugkey \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Android Debug,O=Android,C=US"

echo "Selesai: $KS_FILE"
echo "Commit file ini ke repo (JANGAN dihapus) agar semua build memakai signature yang sama."
