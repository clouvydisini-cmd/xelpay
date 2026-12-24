package id.xelpay.listener

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import kotlin.concurrent.thread

private data class TutorialSlide(
    val icon: String,
    val title: String,
    val desc: String,
    val tip: String
)

class MainActivity : Activity() {
    // Tutorial & izin wajib
    private lateinit var screenTutorial: View
    private lateinit var screenPermissions: View
    private lateinit var tvTutorialIcon: TextView
    private lateinit var tvTutorialTitle: TextView
    private lateinit var tvTutorialDesc: TextView
    private lateinit var tvTutorialTip: TextView
    private lateinit var tvTutorialDots: TextView
    private lateinit var btnTutorialPrev: Button
    private lateinit var btnTutorialNext: Button
    private lateinit var tvPermissionProgress: TextView
    private lateinit var tvPermNotifStatus: TextView
    private lateinit var tvPermAccessStatus: TextView
    private lateinit var tvPermBatteryStatus: TextView
    private lateinit var tvPermInstallStatus: TextView
    private lateinit var btnPermNotif: Button
    private lateinit var btnPermAccess: Button
    private lateinit var btnPermBattery: Button
    private lateinit var btnPermInstall: Button
    private lateinit var btnPermissionStart: Button
    private lateinit var tvPermissionHint: TextView

    private var tutorialIndex = 0
    private var tutorialForOnboarding = false
    private val tutorialSlides = listOf(
        TutorialSlide("👋", "Selamat datang di XelPay", "XelPay mendeteksi notifikasi pembayaran GoPay Merchant atau DANA sesuai pilihan Anda, lalu mengirimkannya ke server XelPay. Dashboard merchant tetap tersedia di browser.", "Tutorial ini menjelaskan cara memakai app. Setelah ini Anda akan mengatur izin wajib."),
        TutorialSlide("🔐", "Login sekali", "Masuk dengan akun web XelPay. Token listener terisi otomatis. Tab Dashboard menampilkan status, tab Aktivitas menampilkan riwayat notifikasi.", "Gunakan email dan kata sandi akun XelPay Anda saat login pertama."),
        TutorialSlide("🔔", "Listener 24 jam", "Aktifkan akses notifikasi dan layanan 24 jam. Untuk GoPay Merchant, listener membaca notifikasi yang berisi kata pembayaran, qris, dan diterima. Untuk DANA, listener membaca notifikasi dari aplikasi DANA (id.dana), lalu mengirim nominalnya ke server.", "Jangan matikan notifikasi pembayaran. Matikan juga optimasi baterai agar listener tetap hidup saat layar tidur."),
        TutorialSlide("🔄", "Update otomatis", "XelPay mengecek versi baru dari GitHub Releases. Jika ada versi baru, muncul dialog update dengan progress unduhan dan installer. Login Anda tetap tersimpan setelah update.", "Izinkan install update agar pembaruan bisa dipasang langsung dari dalam app.")
    )

    // Layar login
    private lateinit var screenLogin: View
    private lateinit var etUrl: EditText
    private lateinit var etEmail: EditText
    private lateinit var etPassword: EditText
    private lateinit var btnLogin: Button

    // Kerangka app + navbar
    private lateinit var appRoot: View
    private lateinit var screenDashboard: View
    private lateinit var screenActivity: View
    private lateinit var screenSettings: View
    private lateinit var navDashboard: TextView
    private lateinit var navActivity: TextView
    private lateinit var navSettings: TextView

    // Tab Dashboard
    private lateinit var tvDashboardStatus: TextView
    private lateinit var tvAccount: TextView
    private lateinit var btnRefreshAccount: Button
    private lateinit var btnOpenWeb: Button
    private lateinit var btnKeepAlive: Button
    private lateinit var btnBattery: Button
    private lateinit var btnAccess: Button

    // Tab Aktivitas
    private lateinit var containerActivity: LinearLayout
    private lateinit var btnClearActivity: Button

    // Tab Pengaturan
    private lateinit var etUrlSettings: EditText
    private lateinit var etEmailSettings: EditText
    private lateinit var etTokenSettings: EditText
    private lateinit var btnSaveSettings: Button
    private lateinit var btnTutorial: Button
    private lateinit var btnLogout: Button
    private lateinit var tvSettingsMsg: TextView
    private lateinit var tvSettingsAccessStatus: TextView
    private lateinit var btnSettingsAccess: Button
    private lateinit var tvSettingsBatteryStatus: TextView
    private lateinit var btnSettingsBattery: Button

    private var currentTab = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        screenTutorial = findViewById(R.id.screenTutorial)
        screenPermissions = findViewById(R.id.screenPermissions)
        tvTutorialIcon = findViewById(R.id.tvTutorialIcon)
        tvTutorialTitle = findViewById(R.id.tvTutorialTitle)
        tvTutorialDesc = findViewById(R.id.tvTutorialDesc)
        tvTutorialTip = findViewById(R.id.tvTutorialTip)
        tvTutorialDots = findViewById(R.id.tvTutorialDots)
        btnTutorialPrev = findViewById(R.id.btnTutorialPrev)
        btnTutorialNext = findViewById(R.id.btnTutorialNext)
        tvPermissionProgress = findViewById(R.id.tvPermissionProgress)
        tvPermNotifStatus = findViewById(R.id.tvPermNotifStatus)
        tvPermAccessStatus = findViewById(R.id.tvPermAccessStatus)
        tvPermBatteryStatus = findViewById(R.id.tvPermBatteryStatus)
        tvPermInstallStatus = findViewById(R.id.tvPermInstallStatus)
        btnPermNotif = findViewById(R.id.btnPermNotif)
        btnPermAccess = findViewById(R.id.btnPermAccess)
        btnPermBattery = findViewById(R.id.btnPermBattery)
        btnPermInstall = findViewById(R.id.btnPermInstall)
        btnPermissionStart = findViewById(R.id.btnPermissionStart)
        tvPermissionHint = findViewById(R.id.tvPermissionHint)

        screenLogin = findViewById(R.id.screenLogin)
        etUrl = findViewById(R.id.etUrl)
        etEmail = findViewById(R.id.etEmail)
        etPassword = findViewById(R.id.etPassword)
        btnLogin = findViewById(R.id.btnLogin)

        appRoot = findViewById(R.id.appRoot)
        screenDashboard = findViewById(R.id.screenDashboard)
        screenActivity = findViewById(R.id.screenActivity)
        screenSettings = findViewById(R.id.screenSettings)
        navDashboard = findViewById(R.id.navDashboard)
        navActivity = findViewById(R.id.navActivity)
        navSettings = findViewById(R.id.navSettings)

        tvDashboardStatus = findViewById(R.id.tvDashboardStatus)
        tvAccount = findViewById(R.id.tvAccount)
        btnRefreshAccount = findViewById(R.id.btnRefreshAccount)
        btnOpenWeb = findViewById(R.id.btnOpenWeb)
        btnKeepAlive = findViewById(R.id.btnKeepAlive)
        btnBattery = findViewById(R.id.btnBattery)
        btnAccess = findViewById(R.id.btnAccess)

        containerActivity = findViewById(R.id.containerActivity)
        btnClearActivity = findViewById(R.id.btnClearActivity)

        etUrlSettings = findViewById(R.id.etUrlSettings)
        etEmailSettings = findViewById(R.id.etEmailSettings)
        etTokenSettings = findViewById(R.id.etTokenSettings)
        btnSaveSettings = findViewById(R.id.btnSaveSettings)
        btnTutorial = findViewById(R.id.btnTutorial)
        btnLogout = findViewById(R.id.btnLogout)
        tvSettingsMsg = findViewById(R.id.tvSettingsMsg)
        tvSettingsAccessStatus = findViewById(R.id.tvSettingsAccessStatus)
        btnSettingsAccess = findViewById(R.id.btnSettingsAccess)
        tvSettingsBatteryStatus = findViewById(R.id.tvSettingsBatteryStatus)
        btnSettingsBattery = findViewById(R.id.btnSettingsBattery)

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
        navDashboard.setOnClickListener { selectTab(0) }
        navActivity.setOnClickListener { selectTab(1) }
        navSettings.setOnClickListener { selectTab(2) }

        btnRefreshAccount.setOnClickListener { refreshDashboard() }
        btnOpenWeb.setOnClickListener { openWeb() }
        btnAccess.setOnClickListener { openNotificationAccess() }
        btnKeepAlive.setOnClickListener { startKeepAlive() }
        btnBattery.setOnClickListener { requestBatteryOptimization() }

        btnClearActivity.setOnClickListener {
            ActivityLog.clear(this)
            renderActivity()
            Toast.makeText(this, "Riwayat dihapus.", Toast.LENGTH_SHORT).show()
        }

        btnSaveSettings.setOnClickListener { saveSettings() }
        btnTutorial.setOnClickListener { showTutorial(false) }
        btnLogout.setOnClickListener { confirmLogout() }
        btnSettingsAccess.setOnClickListener { openNotificationAccess() }
        btnSettingsBattery.setOnClickListener { requestBatteryOptimization() }

        btnTutorialPrev.setOnClickListener {
            if (tutorialIndex > 0) {
                tutorialIndex--
                renderTutorial()
            } else if (!tutorialForOnboarding) {
                finishTutorial()
            }
        }
        btnTutorialNext.setOnClickListener {
            if (tutorialIndex < tutorialSlides.lastIndex) {
                tutorialIndex++
                renderTutorial()
            } else if (tutorialForOnboarding) {
                showPermissions()
            } else {
                finishTutorial()
            }
        }
        btnPermNotif.setOnClickListener { requestNotificationPermissionIfNeeded(); refreshPermissions() }
        btnPermAccess.setOnClickListener { openNotificationAccess() }
        btnPermBattery.setOnClickListener { requestBatteryOptimization() }
        btnPermInstall.setOnClickListener { requestInstallPermission() }
        btnPermissionStart.setOnClickListener { completeOnboarding() }

        if (!prefs.getBoolean("onboarded", false)) {
            showTutorial(true)
        } else {
            routeAfterOnboarding()
        }
        UpdateManager.check(this)
    }

    override fun onResume() {
        super.onResume()
        if (::screenPermissions.isInitialized && screenPermissions.visibility == View.VISIBLE) {
            refreshPermissions()
        }
        if (::appRoot.isInitialized && appRoot.visibility == View.VISIBLE) {
            refreshDashboard()
            if (currentTab == 1) renderActivity()
            val token = ListenerApi.token(this)
            if (token.isNotEmpty()) KeepAliveService.start(this)
        }
        UpdateManager.resumePending(this)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 1001 && ::screenPermissions.isInitialized && screenPermissions.visibility == View.VISIBLE) {
            refreshPermissions()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (::screenPermissions.isInitialized && screenPermissions.visibility == View.VISIBLE) {
            showTutorial(tutorialForOnboarding)
            return
        }
        if (::screenTutorial.isInitialized && screenTutorial.visibility == View.VISIBLE) {
            if (!tutorialForOnboarding) {
                finishTutorial()
            } else if (tutorialIndex > 0) {
                tutorialIndex--
                renderTutorial()
            } else {
                moveTaskToBack(true)
            }
            return
        }
        if (::appRoot.isInitialized && appRoot.visibility == View.VISIBLE) {
            if (currentTab != 0) {
                selectTab(0)
                return
            }
        }
        @Suppress("DEPRECATION")
        super.onBackPressed()
    }

    // ---------- Tutorial & izin ----------
    private fun showTutorial(forOnboarding: Boolean) {
        tutorialForOnboarding = forOnboarding
        tutorialIndex = 0
        screenLogin.visibility = View.GONE
        screenPermissions.visibility = View.GONE
        appRoot.visibility = View.GONE
        screenTutorial.visibility = View.VISIBLE
        renderTutorial()
    }

    private fun renderTutorial() {
        val slide = tutorialSlides[tutorialIndex]
        tvTutorialIcon.text = slide.icon
        tvTutorialTitle.text = slide.title
        tvTutorialDesc.text = slide.desc
        tvTutorialTip.text = slide.tip
        tvTutorialDots.text = "${tutorialIndex + 1} / ${tutorialSlides.size}"
        val isFirst = tutorialIndex == 0
        val isLast = tutorialIndex == tutorialSlides.lastIndex
        btnTutorialPrev.visibility = if (isFirst && tutorialForOnboarding) View.GONE else View.VISIBLE
        btnTutorialPrev.text = if (isFirst && !tutorialForOnboarding) "Tutup" else "Kembali"
        btnTutorialNext.text = when {
            !isLast -> "Lanjut"
            tutorialForOnboarding -> "Atur Izin"
            else -> "Selesai"
        }
    }

    private fun finishTutorial() {
        screenTutorial.visibility = View.GONE
        if (ListenerApi.token(this).isEmpty()) showLogin() else showApp()
    }

    private fun showPermissions() {
        screenTutorial.visibility = View.GONE
        screenLogin.visibility = View.GONE
        appRoot.visibility = View.GONE
        screenPermissions.visibility = View.VISIBLE
        refreshPermissions()
    }

    private fun notifPermissionGranted(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    }

    private fun installPermissionGranted(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
        return try { packageManager.canRequestPackageInstalls() } catch (_: Exception) { false }
    }

    private fun refreshPermissions() {
        if (!::screenPermissions.isInitialized) return
        val notif = notifPermissionGranted()
        val access = hasNotificationAccess()
        val battery = isBatteryOptimizationIgnored()
        val install = installPermissionGranted()
        stylePermission(tvPermNotifStatus, btnPermNotif, notif, "Notifikasi aktif", "Izinkan Notifikasi")
        stylePermission(tvPermAccessStatus, btnPermAccess, access, "Akses aktif", "Buka Akses Notifikasi")
        stylePermission(tvPermBatteryStatus, btnPermBattery, battery, "Baterai aman", "Matikan Optimasi Baterai")
        stylePermission(tvPermInstallStatus, btnPermInstall, install, "Izin aktif", "Izinkan Install Update")
        val count = listOf(notif, access, battery, install).count { it }
        tvPermissionProgress.text = "$count / 4 izin aktif"
        val allGranted = count == 4
        btnPermissionStart.isEnabled = allGranted
        btnPermissionStart.alpha = if (allGranted) 1f else 0.5f
        tvPermissionHint.text = if (allGranted) "Semua izin aktif. Ketuk tombol di atas untuk mulai." else "Selesaikan keempat izin di atas untuk melanjutkan."
    }

    private fun stylePermission(status: TextView, button: Button, granted: Boolean, okText: String, actionText: String) {
        status.text = "Status: " + if (granted) okText else "Belum aktif"
        status.setTextColor(Color.parseColor(if (granted) "#059669" else "#DC2626"))
        button.isEnabled = !granted
        button.alpha = if (granted) 0.5f else 1f
        button.text = if (granted) "Sudah Aktif" else actionText
    }

    private fun requestInstallPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) { refreshPermissions(); return }
        try { startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))) }
        catch (_: Exception) { Toast.makeText(this, "Tidak bisa membuka pengaturan izin install.", Toast.LENGTH_SHORT).show() }
    }

    private fun completeOnboarding() {
        val allGranted = notifPermissionGranted() && hasNotificationAccess() && isBatteryOptimizationIgnored() && installPermissionGranted()
        if (!allGranted) { refreshPermissions(); Toast.makeText(this, "Selesaikan semua izin dulu.", Toast.LENGTH_LONG).show(); return }
        ListenerApi.prefs(this).edit().putBoolean("onboarded", true).apply()
        KeepAliveService.start(this)
        screenPermissions.visibility = View.GONE
        routeAfterOnboarding()
    }

    private fun routeAfterOnboarding() {
        if (ListenerApi.token(this).isEmpty()) showLogin() else showApp()
    }

    // ---------- Navigasi layar ----------
    private fun showLogin() {
        screenTutorial.visibility = View.GONE
        screenPermissions.visibility = View.GONE
        screenLogin.visibility = View.VISIBLE
        appRoot.visibility = View.GONE
    }

    private fun showApp() {
        screenTutorial.visibility = View.GONE
        screenPermissions.visibility = View.GONE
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
        currentTab = index
        screenDashboard.visibility = if (index == 0) View.VISIBLE else View.GONE
        screenActivity.visibility = if (index == 1) View.VISIBLE else View.GONE
        screenSettings.visibility = if (index == 2) View.VISIBLE else View.GONE

        val active = Color.parseColor("#0284C7")
        val normal = Color.parseColor("#5B7894")
        fun styleNav(view: TextView, isActive: Boolean) {
            view.setTextColor(if (isActive) active else normal)
            view.setTypeface(null, if (isActive) Typeface.BOLD else Typeface.NORMAL)
            view.setBackgroundResource(if (isActive) R.drawable.bg_nav_active else 0)
        }
        styleNav(navDashboard, index == 0)
        styleNav(navActivity, index == 1)
        styleNav(navSettings, index == 2)

        if (index == 0) refreshDashboard()
        if (index == 1) renderActivity()
        if (index == 2) refreshSettingsStatus()
    }

    // ---------- Dashboard ----------
    private fun refreshDashboard() {
        tvDashboardStatus.text = "Memuat status..."
        tvAccount.text = "Memuat akun..."
        thread {
            val result = ListenerApi.fetchAccount(this)
            val access = if (hasNotificationAccess()) "AKTIF" else "BELUM AKTIF"
            val keepAlive = if (KeepAliveService.isRunning(this)) "aktif" else "tidak aktif"
            val battery = if (isBatteryOptimizationIgnored()) "dimatikan" else "aktif"
            val url = ListenerApi.baseUrl(this).ifEmpty { "(belum diatur)" }
            val token = if (ListenerApi.token(this).isEmpty()) "(belum diatur)" else "terisi"
            val providerNow = ListenerApi.provider(this).let { if (it == "dana") "DANA" else "GoPay Merchant" }
            val statusText = "Akses notifikasi: $access\nLayanan 24 jam: $keepAlive\nOptimasi baterai: $battery\nURL server: $url\nToken: $token\nPenyedia: $providerNow"
            runOnUiThread {
                tvDashboardStatus.text = statusText
                if (result.ok && result.account != null) {
                    ListenerApi.prefs(this).edit().putString("provider", result.provider).apply()
                    tvAccount.text = formatAccount(result.account, result.qrisReady)
                } else {
                    tvAccount.text = "Gagal memuat akun: ${result.message}"
                }
            }
        }
    }

    private fun formatAccount(a: org.json.JSONObject, qrisReady: Boolean): String {
        val sb = StringBuilder()
        sb.append("Nama: ").append(a.optString("name", "-")).append("\n")
        sb.append("Email: ").append(a.optString("email", "-")).append("\n")
        sb.append("Peran: ").append(if (a.optString("role") == "admin") "Admin" else "Merchant").append("\n")
        val state = a.optString("state", "-")
        val stateLabel = when (state) { "active" -> "Aktif"; "suspended" -> "Dinonaktifkan"; "expired" -> "Kedaluwarsa"; else -> "Belum aktif" }
        sb.append("Status: ").append(stateLabel).append("\n")
        val plan = a.optJSONObject("plan")
        if (plan != null) {
            sb.append("Paket: ").append(plan.optString("name", "-")).append("\n")
            sb.append("Kuota: ").append(a.optInt("quota_used")).append("/").append(a.optInt("quota_limit")).append("\n")
            sb.append("Berakhir: ").append(a.optString("plan_expires_at", "-")).append("\n")
        } else if (a.optString("role") != "admin") {
            sb.append("Paket: -\n")
        }
        val provider = a.optString("payment_provider") == "dana" || ListenerApi.provider(this) == "dana"
        sb.append("Penyedia: ").append(if (provider) "DANA" else "GoPay Merchant").append("\n")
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
                openExternal(url)
            }
        }
    }

    // ---------- Aktivitas ----------
    private fun renderActivity() {
        containerActivity.removeAllViews()
        val entries = ActivityLog.load(this)
        if (entries.isEmpty()) {
            val tv = TextView(this)
            tv.text = "Belum ada notifikasi pembayaran terdeteksi."
            tv.setTextColor(Color.parseColor("#5B7894"))
            tv.textSize = 13f
            containerActivity.addView(tv)
            return
        }
        val density = resources.displayMetrics.density
        for (e in entries) {
            val card = LinearLayout(this)
            card.orientation = LinearLayout.VERTICAL
            card.setPadding((14 * density).toInt(), (12 * density).toInt(), (14 * density).toInt(), (12 * density).toInt())
            val params = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            params.setMargins(0, 0, 0, (10 * density).toInt())
            card.layoutParams = params
            card.setBackgroundResource(R.drawable.bg_card)
            card.elevation = 2 * density

            val title = TextView(this)
            val amountStr = if (e.amount != null) "Rp ${e.amount}" else "-"
            title.text = "$amountStr  •  ${if (e.status == "success") "Terkirim" else "Gagal"}"
            title.setTextColor(Color.parseColor(if (e.status == "success") "#059669" else "#DC2626"))
            title.textSize = 14f
            title.setTypeface(null, Typeface.BOLD)
            card.addView(title)

            val time = TextView(this)
            time.text = ActivityLog.formatTime(e.time)
            time.setTextColor(Color.parseColor("#5B7894"))
            time.textSize = 11f
            card.addView(time)

            val body = TextView(this)
            body.text = e.text
            body.setTextColor(Color.parseColor("#0B2A45"))
            body.textSize = 12f
            body.setPadding(0, (4 * density).toInt(), 0, 0)
            card.addView(body)

            val msg = TextView(this)
            msg.text = e.message
            msg.setTextColor(Color.parseColor("#5B7894"))
            msg.textSize = 11f
            card.addView(msg)

            containerActivity.addView(card)
        }
    }

    // ---------- Login ----------
    private fun validUrl(url: String): Boolean = url.startsWith("http://") || url.startsWith("https://")

    private fun login() {
        val url = etUrl.text.toString().trim().trimEnd('/')
        val email = etEmail.text.toString().trim()
        val password = etPassword.text.toString()
        if (!validUrl(url)) { Toast.makeText(this, "URL server harus dimulai http:// atau https://", Toast.LENGTH_LONG).show(); return }
        if (email.isEmpty() || password.isEmpty()) { Toast.makeText(this, "Isi email dan kata sandi akun XelPay.", Toast.LENGTH_LONG).show(); return }
        btnLogin.isEnabled = false
        btnLogin.text = "Masuk..."
        thread {
            val result = ListenerApi.login(url, email, password)
            runOnUiThread {
                btnLogin.isEnabled = true
                btnLogin.text = "Masuk"
                if (result.ok && result.token != null) {
                    ListenerApi.prefs(this).edit().putString("url", url).putString("email", email).putString("token", result.token).apply()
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

    // ---------- Listener / izin ----------
    private fun hasNotificationAccess(): Boolean {
        val enabled = Settings.Secure.getString(contentResolver, "enabled_notification_listeners") ?: ""
        return enabled.split(":").any { it.contains(packageName) }
    }

    private fun isBatteryOptimizationIgnored(): Boolean {
        return try {
            val pm = getSystemService(PowerManager::class.java)
            pm.isIgnoringBatteryOptimizations(packageName)
        } catch (_: Exception) { false }
    }

    private fun requestBatteryOptimization() {
        try {
            if (isBatteryOptimizationIgnored()) { Toast.makeText(this, "Optimasi baterai sudah dimatikan.", Toast.LENGTH_SHORT).show(); return }
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply { data = Uri.parse("package:$packageName") }
            startActivity(intent)
        } catch (e: Exception) {
            try { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
            catch (_: Exception) { Toast.makeText(this, "Tidak bisa membuka pengaturan baterai.", Toast.LENGTH_SHORT).show() }
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                try { requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1001) } catch (_: Exception) { }
            }
        }
    }

    private fun openNotificationAccess() {
        try { startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")) }
        catch (e: Exception) { Toast.makeText(this, "Tidak bisa membuka pengaturan notifikasi.", Toast.LENGTH_SHORT).show() }
    }

    private fun startKeepAlive() {
        KeepAliveService.start(this)
        Toast.makeText(this, "Layanan 24 jam dijalankan.", Toast.LENGTH_SHORT).show()
        refreshDashboard()
    }

    // ---------- Pengaturan ----------
    private fun refreshSettingsStatus() {
        val access = if (hasNotificationAccess()) "AKTIF" else "BELUM AKTIF"
        val battery = if (isBatteryOptimizationIgnored()) "dimatikan" else "aktif"
        tvSettingsAccessStatus.text = "Akses notifikasi: $access"
        tvSettingsBatteryStatus.text = "Optimasi baterai: $battery"
        tvSettingsAccessStatus.setTextColor(Color.parseColor(if (hasNotificationAccess()) "#059669" else "#DC2626"))
        tvSettingsBatteryStatus.setTextColor(Color.parseColor(if (isBatteryOptimizationIgnored()) "#059669" else "#DC2626"))
    }

    private fun saveSettings() {
        val url = etUrlSettings.text.toString().trim().trimEnd('/')
        val email = etEmailSettings.text.toString().trim()
        val token = etTokenSettings.text.toString().trim()
        if (!validUrl(url)) { tvSettingsMsg.text = "URL server harus dimulai http:// atau https://"; return }
        if (!token.startsWith("XEL:")) { tvSettingsMsg.text = "Token listener harus dimulai XEL:"; return }
        ListenerApi.prefs(this).edit().putString("url", url).putString("email", email).putString("token", token).apply()
        etUrl.setText(url)
        etEmail.setText(email)
        tvSettingsMsg.text = "Pengaturan disimpan."
        Toast.makeText(this, "Pengaturan disimpan.", Toast.LENGTH_SHORT).show()
        refreshDashboard()
    }

    private fun confirmLogout() {
        AlertDialog.Builder(this)
            .setTitle("Keluar akun?")
            .setMessage("Token akan dihapus dari app ini.")
            .setPositiveButton("Keluar") { _, _ ->
                ListenerApi.prefs(this).edit().remove("token").remove("email").apply()
                KeepAliveService.stop(this)
                etPassword.setText("")
                etTokenSettings.setText("")
                etEmailSettings.setText("")
                etEmail.setText("")
                tvAccount.text = ""
                tvSettingsMsg.text = ""
                tvDashboardStatus.text = ""
                selectTab(0)
                showLogin()
            }
            .setNegativeButton("Batal", null)
            .show()
    }

    private fun openExternal(url: String) {
        try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
        catch (_: Exception) { Toast.makeText(this, "Tidak bisa membuka tautan.", Toast.LENGTH_SHORT).show() }
    }
}