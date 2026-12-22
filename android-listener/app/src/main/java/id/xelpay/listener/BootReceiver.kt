package id.xelpay.listener

import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.service.notification.NotificationListenerService

/**
 * Setelah HP reboot, hidupkan lagi layanan keep-alive dan minta sistem
 * mengikat ulang NotificationListenerService (bila izin akses notifikasi
 * sudah diberikan sebelumnya).
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            action != "android.intent.action.QUICKBOOT_POWERON" &&
            action != "com.htc.intent.action.QUICKBOOT_POWERON"
        ) return

        val prefs = context.getSharedPreferences("xelpay", Context.MODE_PRIVATE)
        val token = prefs.getString("token", "").orEmpty()
        if (token.isEmpty()) return

        try {
            KeepAliveService.start(context)
        } catch (_: Exception) {
        }
        try {
            NotificationListenerService.requestRebind(
                ComponentName(context, PaymentNotificationListener::class.java)
            )
        } catch (_: Exception) {
        }
    }
}