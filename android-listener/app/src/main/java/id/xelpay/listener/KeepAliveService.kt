package id.xelpay.listener

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ComponentName
import android.service.notification.NotificationListenerService
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder

/**
 * Layanan latar depan (foreground) yang menjaga proses listener tetap hidup
 * 24 jam, termasuk saat app ditutup dan layar HP dimatikan (sleep/doze).
 * Juga meminta sistem mengikat ulang NotificationListenerService setelah reboot.
 */
class KeepAliveService : Service() {

    override fun onCreate() {
        super.onCreate()
        createChannel()
        try {
            startForeground(NOTIF_ID, buildNotification())
        } catch (_: Exception) {
        }
        try {
            NotificationListenerService.requestRebind(
                ComponentName(this, PaymentNotificationListener::class.java)
            )
        } catch (_: Exception) {
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            startForeground(NOTIF_ID, buildNotification())
        } catch (_: Exception) {
        }
        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        // Coba hidupkan lagi bila sistem mematikan layanan.
        try {
            val i = Intent(this, KeepAliveService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(i)
            } else {
                startService(i)
            }
        } catch (_: Exception) {
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java) ?: return
            val ch = NotificationChannel(
                CHANNEL_ID,
                "XelPay Listener",
                NotificationManager.IMPORTANCE_LOW
            )
            ch.description = "Menjaga listener tetap berjalan 24 jam"
            ch.setShowBadge(false)
            nm.createNotificationChannel(ch)
        }
    }

    private fun buildNotification(): Notification {
        val pi = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        return builder
            .setContentTitle("XelPay Listener aktif")
            .setContentText("Mendengarkan notifikasi pembayaran 24 jam")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pi)
            .setOngoing(true)
            .build()
    }

    companion object {
        const val CHANNEL_ID = "xelpay_keepalive"
        const val NOTIF_ID = 1001

        fun start(context: Context) {
            val i = Intent(context, KeepAliveService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(i)
            } else {
                context.startService(i)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, KeepAliveService::class.java))
        }

        fun isRunning(context: Context): Boolean {
            // Heuristik sederhana: cek notifikasi aktif.
            return try {
                val nm = context.getSystemService(NotificationManager::class.java)
                nm.activeNotifications.any { it.id == NOTIF_ID }
            } catch (_: Exception) {
                false
            }
        }
    }
}