package id.xelpay.listener

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.service.notification.NotificationListenerService

/**
 * Layanan latar depan (foreground) yang menjaga proses listener tetap hidup
 * 24 jam, termasuk saat app ditutup dan layar HP dimatikan (sleep/doze).
 * Notifikasi layanan bersifat permanen (tidak bisa dihapus / clear all) dan
 * otomatis muncul lagi bila hilang.
 */
class KeepAliveService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private val watchdog = object : Runnable {
        override fun run() {
            ensureNotificationVisible()
            handler.postDelayed(this, 1000L)
        }
    }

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
        handler.post(watchdog)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            startForeground(NOTIF_ID, buildNotification())
        } catch (_: Exception) {
        }
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        // App disapu dari recent apps: jaga layanan tetap hidup.
        try {
            startForeground(NOTIF_ID, buildNotification())
        } catch (_: Exception) {
        }
        handler.removeCallbacks(watchdog)
        handler.postDelayed(watchdog, 500L)
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacks(watchdog)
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

    /** Pasang ulang notifikasi permanen bila dihapus manual atau oleh "hapus semua". */
    private fun ensureNotificationVisible() {
        try {
            val nm = getSystemService(NotificationManager::class.java) ?: return
            val exists = nm.activeNotifications.any {
                it.id == NOTIF_ID && it.packageName == packageName
            }
            if (!exists) {
                val notif = buildNotification()
                startForeground(NOTIF_ID, notif)
                nm.notify(NOTIF_ID, notif)
            }
        } catch (_: Exception) {
        }
    }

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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        }
        val notif = builder
            .setContentTitle("XelPay Listener aktif")
            .setContentText("Mendengarkan notifikasi pembayaran 24 jam")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pi)
            .setCategory(Notification.CATEGORY_SERVICE)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .build()
        notif.flags = notif.flags or Notification.FLAG_NO_CLEAR
        return notif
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
            return try {
                val nm = context.getSystemService(NotificationManager::class.java)
                nm.activeNotifications.any { it.id == NOTIF_ID }
            } catch (_: Exception) {
                false
            }
        }
    }
}