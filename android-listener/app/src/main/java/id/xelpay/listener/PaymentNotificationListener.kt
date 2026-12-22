package id.xelpay.listener

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.concurrent.Executors

/**
 * Membaca SEMUA notifikasi yang masuk, lalu memfilter berdasarkan isi teksnya.
 * Hanya notifikasi yang mengandung kata "pembayaran", "qris", dan "diterima"
 * (case-insensitive) yang diproses, lalu dikirim ke XelPay.
 */
class PaymentNotificationListener : NotificationListenerService() {
    private val executor = Executors.newSingleThreadExecutor()

    companion object {
        /** Kata wajib yang harus ada di teks notifikasi (case-insensitive). */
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
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
        val body = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
            ?: extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            ?: return

        val combined = ((title ?: "") + " " + body).lowercase()
        if (REQUIRED_WORDS.any { !combined.contains(it) }) return

        val amount = parseAmount("${title ?: ""} $body") ?: return
        val postedAt = sbn.postTime

        executor.execute { sendWithRetry(pkg, title, body, amount, postedAt) }
    }

    private fun sendWithRetry(pkg: String, title: String?, text: String, amount: Long, postedAt: Long) {
        // Coba beberapa kali; notifikasi yang sama dalam 15 detik diabaikan server.
        for (attempt in 0 until 5) {
            val result = ListenerApi.sendNotification(
                applicationContext,
                "$title",
                text,
                amount,
                pkg
            )
            if (result.ok) return
            try {
                Thread.sleep(3000L * (attempt + 1))
            } catch (_: InterruptedException) {
                return
            }
        }
    }
}