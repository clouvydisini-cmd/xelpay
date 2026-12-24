package id.xelpay.listener

import android.app.Notification
import android.content.Context
import android.os.PowerManager
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.concurrent.Executors

/**
 * Membaca notifikasi pembayaran sesuai penyedia pilihan user:
 * - GoPay Merchant: package disembunyikan, jadi filter berdasarkan isi teks
 *   yang mengandung kata "pembayaran", "qris", dan "diterima" (case-insensitive).
 * - DANA: package terlihat "id.dana", jadi cukup deteksi dari package tersebut.
 *
 * Dijalankan sebagai layanan yang diikat sistem; KeepAliveService menjaga
 * proses tetap hidup 24 jam (walau app ditutup / layar sleep).
 */
class PaymentNotificationListener : NotificationListenerService() {
    private val executor = Executors.newSingleThreadExecutor()

    companion object {
        private const val PACKAGE_DANA = "id.dana"

        /** Kata wajib untuk notifikasi GoPay Merchant (case-insensitive). */
        private val REQUIRED_WORDS = listOf(
            "pembayaran", "qris", "diterima"
        )

        /** Ambil nominal dari kata "Rp"/"rp", misalnya "Rp 98" -> 98. */
        private val AMOUNT_REGEX = Regex("(?i)rp\\.?\\s*([0-9][0-9.,]*)")

        /** Ambil nominal rupiah dari teks notifikasi: "Rp 98" -> 98. */
        fun parseAmount(text: String): Long? {
            val match = AMOUNT_REGEX.find(text) ?: return null
            var raw = match.groupValues[1]
            raw = raw.replace(Regex("[.,][0-9]{2}$"), "")
            if (Regex("^[0-9]{1,3}([.,][0-9]{3})+$").matches(raw)) {
                raw = raw.replace(Regex("[.,]"), "")
            }
            if (!Regex("^[0-9]+$").matches(raw)) return null
            return raw.toLongOrNull()?.takeIf { it in 1..99_999_999_999L }
        }

        private var wakeLock: PowerManager.WakeLock? = null

        /** Jaga CPU tetap aktif saat memproses/mengirim notifikasi (layar sleep). */
        fun acquireWakeLock(context: Context) {
            if (wakeLock?.isHeld == true) return
            val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "XelPay::ListenerWakeLock").apply {
                setReferenceCounted(false)
                try { acquire(60_000L) } catch (_: Exception) { }
            }
        }

        fun releaseWakeLock() {
            try {
                if (wakeLock?.isHeld == true) wakeLock?.release()
            } catch (_: Exception) {
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        try {
            KeepAliveService.start(applicationContext)
        } catch (_: Exception) {
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        try {
            KeepAliveService.start(applicationContext)
        } catch (_: Exception) {
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
        val body = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
            ?: extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            ?: return

        val provider = ListenerApi.provider(applicationContext)
        if (provider == "dana") {
            // DANA: package terlihat, cukup deteksi dari package id.dana.
            if (pkg != PACKAGE_DANA) return
        } else {
            // GoPay Merchant: package disembunyikan, filter dari isi teks.
            val combined = ((title ?: "") + " " + body).lowercase()
            if (REQUIRED_WORDS.any { !combined.contains(it) }) return
        }

        val amount = parseAmount("${title ?: ""} $body") ?: return
        val postedAt = sbn.postTime

        acquireWakeLock(applicationContext)
        executor.execute {
            try {
                sendWithRetry(pkg, title, body, amount, postedAt)
            } finally {
                releaseWakeLock()
            }
        }
    }

    private fun sendWithRetry(pkg: String, title: String?, text: String, amount: Long, postedAt: Long) {
        val entryId = postedAt.toString() + "_" + amount.toString()
        var lastMessage = ""
        var success = false
        for (attempt in 0 until 5) {
            val result = ListenerApi.sendNotification(
                applicationContext,
                "$title",
                text,
                amount,
                pkg
            )
            lastMessage = result.message
            if (result.ok) { success = true; break }
            try {
                Thread.sleep(3000L * (attempt + 1))
            } catch (_: InterruptedException) {
                return
            }
        }
        ActivityLog.add(
            applicationContext,
            ActivityEntry(
                id = entryId,
                time = postedAt,
                title = title ?: "",
                text = text,
                packageName = pkg,
                amount = amount,
                status = if (success) "success" else "failed",
                message = if (success) "Terkirim ke server" else "Gagal: $lastMessage"
            )
        )
    }
}