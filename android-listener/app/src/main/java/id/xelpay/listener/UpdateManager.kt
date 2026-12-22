package id.xelpay.listener

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

data class AppUpdate(
    val tagName: String,
    val versionName: String,
    val apkUrl: String,
    val forceUpdate: Boolean,
    val changelog: String
)

/**
 * Cek update APK dari GitHub Releases:
 * https://api.github.com/repos/clouvydisini-cmd/xelpay/releases/latest
 *
 * - Bandingkan tag_name dengan versionName app lokal.
 * - Dialog tidak bisa ditutup bila release notes berisi penanda `[force]`.
 * - Unduh APK dengan progress persen, lalu buka installer Android.
 * - Login tidak hilang setelah update karena data app (SharedPreferences) tetap.
 */
object UpdateManager {
    private const val RELEASES_URL =
        "https://api.github.com/repos/clouvydisini-cmd/xelpay/releases/latest"

    private var dialogShowing = false
    private var pendingApkUrl: String? = null
    private var downloading = false

    /** Dipanggil saat aplikasi dibuka. */
    fun check(activity: Activity) {
        if (dialogShowing || downloading) return

        thread {
            val update = fetchLatest()
            if (update == null) return@thread
            try {
                val localVersion = currentVersionName(activity)
                if (!isRemoteNewer(update.versionName, localVersion)) return@thread
                activity.runOnUiThread {
                    if (!activity.isFinishing) showDialog(activity, update)
                }
            } catch (_: Exception) {
            }
        }
    }

    /** Dipanggil dari onResume: lanjutkan update bila izin install baru diberikan. */
    fun resumePending(activity: Activity) {
        val url = pendingApkUrl ?: return
        if (canInstall(activity)) {
            pendingApkUrl = null
            downloadAndInstall(activity, url)
        }
    }

    private fun currentVersionName(activity: Activity): String {
        return try {
            val pm = activity.packageManager
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(activity.packageName, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(activity.packageName, 0)
            }
            info.versionName ?: "0.0.0"
        } catch (_: Exception) {
            "0.0.0"
        }
    }

    private fun parseVersion(text: String): List<Int> {
        val nums = Regex("\\d+").findAll(text).map { it.value.toIntOrNull() ?: 0 }.take(3).toList()
        return when (nums.size) {
            0 -> listOf(0, 0, 0)
            1 -> listOf(nums[0], 0, 0)
            2 -> listOf(nums[0], nums[1], 0)
            else -> nums
        }
    }

    private fun isRemoteNewer(remote: String, local: String): Boolean {
        val r = parseVersion(remote)
        val l = parseVersion(local)
        for (i in 0 until 3) {
            if (r[i] != l[i]) return r[i] > l[i]
        }
        return false
    }

    private fun fetchLatest(): AppUpdate? {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(RELEASES_URL).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 15_000
                setRequestProperty("Accept", "application/vnd.github+json")
                setRequestProperty("User-Agent", "XelPay-Listener-Android/3.0")
            }
            if (conn.responseCode !in 200..299) return null
            val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val json = JSONObject(body)
            val tag = json.optString("tag_name").trim()
            val assets = json.optJSONArray("assets")
            val apkUrl = if (assets != null && assets.length() > 0) {
                assets.optJSONObject(0)?.optString("browser_download_url").orEmpty().trim()
            } else ""
            if (tag.isEmpty() || apkUrl.isEmpty()) return null

            val rawNotes = json.optString("body", "")
            val force = Regex("\\[force\\]|force_update\\s*[:=]\\s*true", RegexOption.IGNORE_CASE)
                .containsMatchIn(rawNotes)
            val notes = rawNotes
                .replace(Regex("\\[force\\]", RegexOption.IGNORE_CASE), "")
                .replace(Regex("force_update\\s*[:=]\\s*true", RegexOption.IGNORE_CASE), "")
                .trim()

            return AppUpdate(
                tagName = tag,
                versionName = tag.removePrefix("v").removePrefix("V").trim(),
                apkUrl = apkUrl,
                forceUpdate = force,
                changelog = notes
            )
        } catch (_: Exception) {
            return null
        } finally {
            conn?.disconnect()
        }
    }

    private fun showDialog(activity: Activity, update: AppUpdate) {
        dialogShowing = true
        val message = buildString {
            append("Versi ").append(update.tagName).append("\n\n")
            append(update.changelog.ifBlank { "Versi baru tersedia." })
        }.trim()

        val builder = AlertDialog.Builder(activity)
            .setTitle("Update tersedia")
            .setMessage(message)
            .setPositiveButton("Update Sekarang", null)
            .setOnDismissListener { dialogShowing = false }

        if (update.forceUpdate) {
            builder.setCancelable(false)
        } else {
            builder.setNegativeButton("Nanti", null)
        }

        val dialog = builder.create()
        dialog.setCanceledOnTouchOutside(!update.forceUpdate)
        dialog.show()
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
            dialog.dismiss()
            startUpdate(activity, update.apkUrl)
        }
    }

    private fun canInstall(activity: Activity): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
        return activity.packageManager.canRequestPackageInstalls()
    }

    private fun startUpdate(activity: Activity, apkUrl: String) {
        if (!canInstall(activity)) {
            pendingApkUrl = apkUrl
            Toast.makeText(activity, "Izinkan install dari sumber tidak dikenal, lalu kembali ke app.", Toast.LENGTH_LONG).show()
            try {
                val intent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${activity.packageName}")
                )
                activity.startActivity(intent)
            } catch (_: Exception) {
                Toast.makeText(activity, "Tidak bisa membuka pengaturan izin install.", Toast.LENGTH_LONG).show()
            }
            return
        }
        downloadAndInstall(activity, apkUrl)
    }

    private fun downloadAndInstall(activity: Activity, apkUrl: String) {
        if (downloading) return
        val fullUrl = if (apkUrl.startsWith("/")) ListenerApi.baseUrl(activity) + apkUrl else apkUrl
        downloading = true

        val density = activity.resources.displayMetrics.density
        val pad = (18 * density).toInt()
        val progress = ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            this.progress = 0
        }
        val label = TextView(activity).apply {
            text = "0%"
            textSize = 14f
            setTextColor(Color.parseColor("#0B2A45"))
            gravity = Gravity.CENTER
            setPadding(0, (8 * density).toInt(), 0, 0)
        }
        val box = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, (14 * density).toInt(), pad, (4 * density).toInt())
            addView(progress)
            addView(label)
        }
        val dialog = AlertDialog.Builder(activity)
            .setTitle("Mengunduh update")
            .setView(box)
            .setCancelable(false)
            .create()
        dialog.show()

        thread {
            var conn: HttpURLConnection? = null
            try {
                val dir = File(activity.getExternalFilesDir(null), "apk").apply { mkdirs() }
                val file = File(dir, "update.apk")
                if (file.exists()) file.delete()

                conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 15_000
                    readTimeout = 30_000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "XelPay-Listener-Android/3.0")
                }
                val code = conn.responseCode
                if (code !in 200..299) throw IllegalStateException("HTTP $code")
                val total = conn.contentLengthLong

                conn.inputStream.use { input ->
                    file.outputStream().use { output ->
                        val buf = ByteArray(16 * 1024)
                        var done = 0L
                        var lastPct = -1
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            output.write(buf, 0, n)
                            done += n
                            if (total > 0) {
                                val pct = ((done * 100) / total).toInt().coerceIn(0, 100)
                                if (pct != lastPct) {
                                    lastPct = pct
                                    activity.runOnUiThread {
                                        progress.progress = pct
                                        label.text = "$pct%"
                                    }
                                }
                            }
                        }
                    }
                }

                activity.runOnUiThread {
                    dialog.dismiss()
                    downloading = false
                    if (!activity.isFinishing) installApk(activity, file)
                }
            } catch (e: Exception) {
                activity.runOnUiThread {
                    dialog.dismiss()
                    downloading = false
                    Toast.makeText(activity, "Gagal mengunduh update: ${e.message ?: "kesalahan"}", Toast.LENGTH_LONG).show()
                }
            } finally {
                conn?.disconnect()
            }
        }
    }

    private fun installApk(activity: Activity, file: File) {
        try {
            val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(activity, "Gagal membuka installer: ${e.message ?: "kesalahan"}", Toast.LENGTH_LONG).show()
        }
    }
}
