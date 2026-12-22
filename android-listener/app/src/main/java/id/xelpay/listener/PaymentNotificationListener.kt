package id.xelpay.listener

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.concurrent.Executors

/**
 * Hanya membaca notifikasi pembayaran masuk dari aplikasi GoPay (GoPay Merchant / GoPay),
 * lalu mengirimnya ke XelPay: POST {url}/api/listener/notifications dengan token akun.
 */
class PaymentNotificationListener : NotificationListenerService() {
    private val executor = Executors.newSingleThreadExecutor()

    companion object {
        /**
         * Hanya paket GoPay yang dipantau. Notifikasi aplikasi lain (DANA, BRI, dll.) diabaikan.
         * GoPay Merchant = com.gojek.gopaymerchant, GoPay = com.gojek.gopay.
         */
        private val PACKAGES = setOf(
            "com.gojek.gopaymerchant",
            "com.gojek.gopay"
        )

        private val INCOMING_WORDS = listOf(
            "menerima", "diterima", "masuk", "berhasil", "dibayar",
            "pembayaran", "received", "paid", "payment"
        )

        private val AMOUNT_REGEX = Regex("(?:Rp|IDR)\\.?\\s*([0-9][0-9.,]*)", RegexOption.IGNORE_CASE)

        /** Ambil nominal rupiah dari teks notifikasi: "Rp75.000" -> 75000. */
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
        if (!PACKAGES.contains(pkg)) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
        val body = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
            ?: extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            ?: return

        val combined = ((title ?: "") + " " + body).lowercase()
        if (INCOMING_WORDS.none { combined.contains(it) }) return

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
