# XelPay Listener (Android)

Aplikasi Android kecil untuk **auto-acc pembayaran QRIS**. App ini membaca **semua** notifikasi yang masuk, lalu memfilter berdasarkan isi teksnya.
Hanya notifikasi yang mengandung kata "pembayaran", "qris", dan "diterima" (case-insensitive)
yang diproses, lalu dikirim ke XelPay:

```
POST {URL_SERVER}/api/listener/notifications
Authorization: Bearer XEL:...
Content-Type: application/json

{ "amount": 75057, "title": "...", "text": "Anda menerima Rp75.057 ...", "package": "com.gojek.gopaymerchant" }
```

Notifikasi aplikasi lain (DANA, BRI, dan lainnya) diabaikan. Server lalu mencocokkan nominal
dengan transaksi `pending` milik akun Anda yang nominalnya sama (nominal sudah memuat markup dan
kode unik 1–200), menandai lunas, dan mengirim webhook. App ini **tidak** memakai API resmi GoPay;
ini jalur alternatif karena merchant perorangan tidak mendapat callback resmi dari GoPay.

## Fitur

- `NotificationListenerService` untuk menangkap notifikasi masuk.
- Membaca semua notifikasi, lalu memproses yang mengandung kata "pembayaran", "qris",
  dan "diterima" (case-insensitive) serta nominal `Rp...`.
- Login dengan **akun web XelPay** (email + kata sandi) lewat `POST /api/listener/login`; token
  `XEL:...` terisi otomatis. Token juga masih bisa ditempel manual di tab Pengaturan.
- **Navbar bawah** dengan 3 layar terpisah: **Akun**, **Listener**, **Pengaturan**.
- Tab **Akun** menampilkan nama, email, peran, status, paket, kuota, dan status QRIS. Tombol
  **Buka Web XelPay** membuka dashboard di browser tanpa login ulang (lewat token 5 menit
  `/api/auth/auto-login`).
- Nominal diambil otomatis (`Rp75.000` → `75000`; `Rp 1.250.000,00` → `1250000`).
- Kirim ke server dengan token akun, ulang otomatis sampai 5 kali bila gagal.
- **Layanan 24 jam**: foreground service dengan notifikasi tetap, partial wake lock saat
  memproses notifikasi, dan auto-start setelah HP reboot, agar listener tetap berjalan
  walau app ditutup dan layar sleep.
- Tombol **Matikan Optimasi Baterai** untuk meminta pengecualian Doze/baterai.
- Tanpa dependensi pihak ketiga; hanya Android SDK standar.

## Build APK

Pilih salah satu:

1. **Android Studio** — buka folder `android-listener/`, tunggu Gradle sync, lalu
   *Build → Build Bundle(s)/APK(s) → Build APK(s)*.
2. **Command line** — perlu JDK 17, Android SDK (platform 35, build-tools), dan Gradle 8.9+:
   ```bash
   cd android-listener
   gradle wrapper            # sekali saja, untuk membuat ./gradlew
   ./gradlew assembleDebug   # APK: app/build/outputs/apk/debug/app-debug.apk
   ```
   Atau dengan `ANDROID_HOME` dan `JAVA_HOME` yang sudah diatur.

## Cara Pakai

1. Pasang APK di HP Android yang terpasang **GoPay Merchant**.
2. Buka **XelPay Listener**, lalu isi:
   - **URL Server**: alamat XelPay, misalnya `https://xelpay.domain-anda.com`
   - **Email** dan **Kata Sandi**: akun web XelPay Anda
   - Tekan **Masuk**. Setelah berhasil, app masuk ke layar **Akun** dengan navbar bawah.
3. Tab **Akun**: lihat info akun. Tekan **Buka Web XelPay** untuk membuka dashboard di browser
   tanpa login ulang.
4. Tab **Listener**: tekan **Aktifkan Akses Notifikasi** → izinkan XelPay Listener.
5. Tab **Pengaturan**: ubah URL, email, atau tempel token `XEL:...` manual, lalu **Simpan
   Pengaturan**. Tombol **Keluar Akun** menghapus token dari app.
6. Pastikan notifikasi GoPay Merchant tidak dimatikan dan HP terhubung internet.
   Matikan optimasi baterai untuk app ini bila perlu.
7. Uji dengan membuat transaksi di XelPay, lalu di tab **Listener** tekan **Kirim Tes ke Server**
   (mengirim notifikasi `Rp1.000`), atau kirim notifikasi tes dari menu Listener di dashboard.

## Batasan

- Butuh HP Android yang menyala dan terhubung internet.
- Hanya bekerja untuk notifikasi yang tampil dari aplikasi GoPay. Bila notifikasi
  dimatikan atau disembunyikan, pembayaran tidak terdeteksi otomatis; konfirmasi manual
  dari dashboard tetap bisa.
- Bila ada beberapa transaksi `pending` dengan nominal sama, server menandai yang paling lama.
- `usesCleartextTraffic="true"` hanya untuk pengujian lokal (`http://`). Untuk produksi,
  gunakan HTTPS.
