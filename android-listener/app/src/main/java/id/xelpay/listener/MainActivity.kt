package id.xelpay.listener

import android.app.Activity
import android.app.AlertDialog
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject
import kotlin.concurrent.thread

class MainActivity : Activity() {
    // Layar login
    private lateinit var screenLogin: View
    private lateinit var etUrl: EditText
    private lateinit var etEmail: EditText
    private lateinit var etPassword: EditText
    private lateinit var btnLogin: Button

    // Kerangka app + navbar
    private lateinit var appRoot: View
    private lateinit var screenAccount: View
    private lateinit var screenListener: View
    private lateinit var screenSettings: View
    private lateinit var navAccount: TextView
    private lateinit var navListener: TextView
    private lateinit var navSettings: TextView

    // Tab Akun
    private lateinit var tvAccount: TextView
    private lateinit var btnRefreshAccount: Button
    private lateinit var btnOpenWeb: Button

    // Tab Listener
    private lateinit var tvListenerStatus: TextView
    private lateinit var btnAccess: Button
    private lateinit var btnTest: Button
    private lateinit var btnKeepAlive: Button
    private lateinit var btnBattery: Button

    // Tab Pengaturan
    private lateinit var etUrlSettings: EditText
    private lateinit var etEmailSettings: EditText
    private lateinit var etTokenSettings: EditText
    private lateinit var btnSaveSettings: Button
    private lateinit var btnLogout: Button
    private lateinit var tvSettingsMsg: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        screenLogin = findViewById(R.id.screenLogin)
        etUrl = findViewById(R.id.etUrl)
        etEmail = findViewById(R.id.etEmail)
        etPassword = findViewById(R.id.etPassword)
        btnLogin = findViewById(R.id.btnLogin)

        appRoot = findViewById(R.id.appRoot)
        screenAccount = findViewById(R.id.screenAccount)
        screenListener = findViewById(R.id.screenListener)
        screenSettings = findViewById(R.id.screenSettings)
        navAccount = findViewById(R.id.navAccount)
        navListener = findViewById(R.id.navListener)
        navSettings = findViewById(R.id.navSettings)

        tvAccount = findViewById(R.id.tvAccount)
        btnRefreshAccount = findViewById(R.id.btnRefreshAccount)
        btnOpenWeb = findViewById(R.id.btnOpenWeb)

        tvListenerStatus = findViewById(R.id.tvListenerStatus)
        btnAccess = findViewById(R.id.btnAccess)
        btnTest = findViewById(R.id.btnTest)
        btnKeepAlive = findViewById(R.id.btnKeepAlive)
        btnBattery = findViewById(R.id.btnBattery)

        etUrlSettings = findViewById(R.id.etUrlSettings)
        etEmailSettings = findViewById(R.id.etEmailSettings)
        etTokenSettings = findViewById(R.id.etTokenSettings)
        btnSaveSettings = findViewById(R.id.btnSaveSettings)
        btnLogout = findViewById(R.id.btnLogout)
        tvSettingsMsg = findViewById(R.id.tvSettingsMsg)

        val prefs = ListenerApi.prefs(this)
        val savedUrl = prefs.getString("url", "").orEmpty()
        val savedEmail = prefs.getString("email", "").orEmpty()
        val savedToken = prefs.getString("token", "").orEmpty()
        etUrl.setText(savedUrl)
        etEmail.setText(savedEmail)
        etUrlSettings.setText(savedUrl)
        etEmailSettings.setText(savedEmail)
        etTokenSettings.setText(savedToken)

        btnLogin.setOnClickListener { login() }
        navAccount.setOnClickListener { selectTab(0) }
        navListener.setOnClickListener { selectTab(1) }
        navSettings.setOnClickListener { selectTab(2) }
        btnRefreshAccount.setOnClickListener { refreshAccount() }
        btnOpenWeb.setOnClickListener { openWeb() }
        btnAccess.setOnClickListener { openNotificationAccess() }
        btnTest.setOnClickListener { sendTest() }
        btnKeepAlive.setOnClickListener { startKeepAlive() }
        btnBattery.setOnClickListener { requestBatteryOptimization() }
        btnSaveSettings.setOnClickListener { saveSettings() }
        btnLogout.setOnClickListener { confirmLogout() }

        requestNotificationPermissionIfNeeded()
        if (savedToken.isEmpty()) showLogin() else {
            showApp()
            KeepAliveService.start(this)
        }
        // Cek update APK di Supabase setiap app dibuka.
        UpdateManager.check(this)
    }

    override fun onResume() {
        super.onResume()
        if (::appRoot.isInitialized && appRoot.visibility == View.VISIBLE) {
            refreshListenerStatus()
            val token = ListenerApi.token(this)
            if (token.isNotEmpty()) KeepAliveService.start(this)
        }
        // Lanjutkan update bila izin install baru saja diberikan.
        UpdateManager.resumePending(this)
    }

    /* ---------- Navigasi layar ---------- */

    private fun showLogin() {
        screenLogin.visibility = View.VISIBLE
        appRoot.visibility = View.GONE
    }

    private fun showApp() {
        screenLogin.visibility = View.GONE
        appRoot.visibility = View.VISIBLE
        val prefs = ListenerApi.prefs(this)
        val url = prefs.getString("url", "").orEmpty()
        val email = prefs.getString("email", "").orEmpty()
        val token = prefs.getString("token", "").orEmpty()
        etUrlSettings.setText(url)
        etEmailSettings.setText(email)
        etTokenSettings.setText(token)
        selectTab(0)
    }

    private fun selectTab(index: Int) {
        screenAccount.visibility = if (index == 0) View.VISIBLE else View.GONE
        screenListener.visibility = if (index == 1) View.VISIBLE else View.GONE
        screenSettings.visibility = if (index == 2) View.VISIBLE else View.GONE

        val active = Color.parseColor("#0284C7")
        val normal = Color.parseColor("#5B7894")
        val activeBg = Color.parseColor("#E0F2FE")
        val transparent = Color.TRANSPARENT

        styleNav(navAccount, index == 0, active, normal, activeBg, transparent)
        styleNav(navListener, index == 1, active, normal, activeBg, transparent)
        styleNav(navSettings, index == 2, active, normal, activeBg, transparent)

        if (index == 0) refreshAccount()
        if (index == 1) refreshListenerStatus()
    }

    private fun styleNav(view: TextView, active: Boolean, activeColor: Int, normalColor: Int, activeBg: Int, transparent: Int) {
        view.setTextColor(if (active) activeColor else normalColor)
        view.setTypeface(null, if (active) Typeface.BOLD else Typeface.NORMAL)
        view.setBackgroundResource(if (active) R.drawable.bg_nav_active else 0)
    }

    /* ---------- Login & akun ---------- */

    private fun validUrl(url: String): Boolean =
        url.startsWith("http://") || url.startsWith("https://")

    private fun login() {
        val url = etUrl.text.toString().trim().trimEnd('/')
        val email = etEmail.text.toString().trim()
        val password = etPassword.text.toString()

        if (!validUrl(url)) {
            Toast.makeText(this, "URL server harus dimulai http:// atau https://", Toast.LENGTH_LONG).show()
            return
        }
        if (email.isEmpty() || password.isEmpty()) {
            Toast.makeText(this, "Isi email dan kata sandi akun XelPay.", Toast.LENGTH_LONG).show()
            return
        }

        btnLogin.isEnabled = false
        btnLogin.text = "Masuk..."
        thread {
            val result = ListenerApi.login(url, email, password)
            runOnUiThread {
                btnLogin.isEnabled = true
                btnLogin.text = "Masuk"
                if (result.ok && result.token != null) {
                    ListenerApi.prefs(this)
                        .edit()
                        .putString("url", url)
                        .putString("email", email)
                        .putString("token", result.token)
                        .apply()
                    etPassword.setText("")
                    Toast.makeText(this, "Login berhasil.", Toast.LENGTH_SHORT).show()
                    showApp()
                    KeepAliveService.start(this)
                } else {
                    Toast.makeText(this, "Login gagal: ${result.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun refreshAccount() {
        tvAccount.text = "Memuat akun..."
        thread {
            val result = ListenerApi.fetchAccount(this)
            runOnUiThread {
                if (result.ok && result.account != null) {
                    tvAccount.text = formatAccount(result.account, result.qrisReady)
                } else {
                    tvAccount.text = "Gagal memuat akun: ${result.message}"
                }
            }
        }
    }

    private fun formatAccount(a: JSONObject, qrisReady: Boolean): String {
        val sb = StringBuilder()
        sb.append("Nama: ").append(a.optString("name", "-")).append("\n")
        sb.append("Email: ").append(a.optString("email", "-")).append("\n")
        sb.append("Peran: ").append(if (a.optString("role") == "admin") "Admin" else "Merchant").append("\n")

        val state = a.optString("state", "-")
        val stateLabel = when (state) {
            "active" -> "Aktif"
            "suspended" -> "Dinonaktifkan"
            "expired" -> "Kedaluwarsa"
            else -> "Belum aktif"
        }
        sb.append("Status: ").append(stateLabel).append("\n")

        val plan = a.optJSONObject("plan")
        if (plan != null) {
            sb.append("Paket: ").append(plan.optString("name", "-")).append("\n")
            sb.append("Kuota: ").append(a.optInt("quota_used")).append("/").append(a.optInt("quota_limit")).append("\n")
            sb.append("Berakhir: ").append(a.optString("plan_expires_at", "-")).append("\n")
        } else if (a.optString("role") != "admin") {
            sb.append("Paket: -\n")
        }
        sb.append("QRIS: ").append(if (qrisReady) "siap" else "belum diatur").append("\n")
        sb.append("Pesan: ").append(a.optString("message", "-"))
        return sb.toString()
    }

    private fun openWeb() {
        btnOpenWeb.isEnabled = false
        thread {
            val result = ListenerApi.fetchAccount(this)
            val url = result.webLoginUrl ?: (ListenerApi.baseUrl(this) + "/dashboard")
            runOnUiThread {
                btnOpenWeb.isEnabled = true
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                } catch (e: Exception) {
                    Toast.makeText(this, "Tidak bisa membuka browser.", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    /* ---------- Listener ---------- */

    private fun hasNotificationAccess(): Boolean {
        val enabled = Settings.Secure.getString(contentResolver, "enabled_notification_listeners") ?: ""
        return enabled.split(":").any { it.contains(packageName) }
    }

    private fun refreshListenerStatus() {
        val access = if (hasNotificationAccess()) "AKTIF" else "BELUM AKTIF"
        val url = ListenerApi.baseUrl(this).ifEmpty { "(belum diatur)" }
        val token = if (ListenerApi.token(this).isEmpty()) "(belum diatur)" else "terisi"
        val keepAlive = if (KeepAliveService.isRunning(this)) "aktif" else "tidak aktif"
        val battery = if (isBatteryOptimizationIgnored()) "dimatikan" else "aktif"
        tvListenerStatus.text = "Akses notifikasi: $access\nLayanan 24 jam: $keepAlive\nOptimasi baterai: $battery\nURL server: $url\nToken: $token"
    }

    private fun startKeepAlive() {
        KeepAliveService.start(this)
        Toast.makeText(this, "Layanan 24 jam dijalankan.", Toast.LENGTH_SHORT).show()
        refreshListenerStatus()
    }

    private fun isBatteryOptimizationIgnored(): Boolean {
        return try {
            val pm = getSystemService(PowerManager::class.java)
            pm.isIgnoringBatteryOptimizations(packageName)
        } catch (_: Exception) {
            false
        }
    }

    private fun requestBatteryOptimization() {
        try {
            if (isBatteryOptimizationIgnored()) {
                Toast.makeText(this, "Optimasi baterai sudah dimatikan.", Toast.LENGTH_SHORT).show()
                return
            }
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:$packageName")
            }
            startActivity(intent)
        } catch (e: Exception) {
            try {
                startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
            } catch (_: Exception) {
                Toast.makeText(this, "Tidak bisa membuka pengaturan baterai.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                try {
                    requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1001)
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun openNotificationAccess() {
        try {
            startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"))
        } catch (e: Exception) {
            Toast.makeText(this, "Tidak bisa membuka pengaturan notifikasi.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun sendTest() {
        val context: Context = this
        tvListenerStatus.text = "Mengirim tes ke server..."
        thread {
            val result = ListenerApi.sendNotification(
                context,
                "Tes XelPay Listener",
                "Pembayaran QRIS diterima Rp1.000 dari pembeli (tes)",
                1000L,
                "id.xelpay.listener"
            )
            runOnUiThread {
                refreshListenerStatus()
                val info = if (result.ok) "Tes berhasil: ${result.message}" else "Tes gagal: ${result.message}"
                tvListenerStatus.append("\n$info")
            }
        }
    }

    /* ---------- Pengaturan ---------- */

    private fun saveSettings() {
        val url = etUrlSettings.text.toString().trim().trimEnd('/')
        val email = etEmailSettings.text.toString().trim()
        val token = etTokenSettings.text.toString().trim()

        if (!validUrl(url)) {
            tvSettingsMsg.text = "URL server harus dimulai http:// atau https://"
            return
        }
        if (!token.startsWith("XEL:")) {
            tvSettingsMsg.text = "Token listener harus dimulai XEL:"
            return
        }

        ListenerApi.prefs(this)
            .edit()
            .putString("url", url)
            .putString("email", email)
            .putString("token", token)
            .apply()
        tvSettingsMsg.text = "Pengaturan disimpan."
        Toast.makeText(this, "Pengaturan disimpan.", Toast.LENGTH_SHORT).show()
    }

    private fun confirmLogout() {
        AlertDialog.Builder(this)
            .setTitle("Keluar akun?")
            .setMessage("Token akan dihapus dari app ini.")
            .setPositiveButton("Keluar") { _, _ ->
                ListenerApi.prefs(this).edit().remove("token").remove("email").apply()
                etPassword.setText("")
                etTokenSettings.setText("")
                tvSettingsMsg.text = ""
                showLogin()
            }
            .setNegativeButton("Batal", null)
            .show()
    }
}
