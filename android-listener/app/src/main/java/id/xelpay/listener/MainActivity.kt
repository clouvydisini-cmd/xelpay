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
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.ProgressBar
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
        TutorialSlide(
            "👋",
            "Selamat datang di XelPay",
            "XelPay menggabungkan dashboard web dan listener pembayaran dalam satu app. Bagian depan menampilkan dashboard, bagian belakang membaca notifikasi pembayaran QRIS.",
            "Tutorial ini menjelaskan cara memakai app. Setelah ini Anda akan mengatur izin wajib."
        ),
        TutorialSlide(
            "🔐",
            "Login sekali",
            "Buka tab Website untuk melihat dashboard langsung tanpa login ulang. Tab Akun menampilkan info akun, tab Listener menampilkan status listener, dan tab Pengaturan berisi token serta tombol keluar.",
            "Gunakan email dan kata sandi akun XelPay Anda saat login pertama."
        ),
        TutorialSlide(
            "🔔",
            "Listener 24 jam",
            "Aktifkan akses notifikasi dan layanan 24 jam. Listener akan membaca notifikasi yang berisi kata pembayaran, qris, dan diterima, lalu mengirim nominalnya ke server.",
            "Jangan matikan notifikasi pembayaran. Matikan juga optimasi baterai agar listener tetap hidup saat layar tidur."
        ),
        TutorialSlide(
            "🔄",
            "Update otomatis",
            "XelPay mengecek versi baru dari GitHub Releases. Jika ada versi baru, muncul dialog update dengan progress unduhan dan installer. Login Anda tetap tersimpan setelah update.",
            "Izinkan install update agar pembaruan bisa dipasang langsung dari dalam app."
        )
    )

    // Layar login
    private lateinit var screenLogin: View
    private lateinit var etUrl: EditText
    private lateinit var etEmail: EditText
    private lateinit var etPassword: EditText
    private lateinit var btnLogin: Button

    // Kerangka app + navbar
    private lateinit var appRoot: View
    private lateinit var screenWeb: View
    private lateinit var screenAccount: View
    private lateinit var screenListener: View
    private lateinit var screenSettings: View
    private lateinit var navWebsite: TextView
    private lateinit var navAccount: TextView
    private lateinit var navListener: TextView
    private lateinit var navSettings: TextView

    // Tab Beranda (WebView dashboard XelPay)
    private lateinit var webView: WebView
    private lateinit var webProgress: ProgressBar

    // Tab Akun
    private lateinit var tvAccount: TextView
    private lateinit var btnRefreshAccount: Button
    private lateinit var btnLogoutAccount: Button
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
    private lateinit var btnTutorial: Button
    private lateinit var btnLogout: Button
    private lateinit var tvSettingsMsg: TextView

    private var currentTab = 0
    private var webLoaded = false
    private var webLoading = false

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
        screenWeb = findViewById(R.id.screenWeb)
        screenAccount = findViewById(R.id.screenAccount)
        screenListener = findViewById(R.id.screenListener)
        screenSettings = findViewById(R.id.screenSettings)
        navWebsite = findViewById(R.id.navWebsite)
        navAccount = findViewById(R.id.navAccount)
        navListener = findViewById(R.id.navListener)
        navSettings = findViewById(R.id.navSettings)

        tvAccount = findViewById(R.id.tvAccount)
        btnRefreshAccount = findViewById(R.id.btnRefreshAccount)
        btnLogoutAccount = findViewById(R.id.btnLogoutAccount)
        btnOpenWeb = findViewById(R.id.btnOpenWeb)

        webView = findViewById(R.id.webView)
        webProgress = findViewById(R.id.webProgress)

        tvListenerStatus = findViewById(R.id.tvListenerStatus)
        btnAccess = findViewById(R.id.btnAccess)
        btnTest = findViewById(R.id.btnTest)
        btnKeepAlive = findViewById(R.id.btnKeepAlive)
        btnBattery = findViewById(R.id.btnBattery)

        etUrlSettings = findViewById(R.id.etUrlSettings)
        etEmailSettings = findViewById(R.id.etEmailSettings)
        etTokenSettings = findViewById(R.id.etTokenSettings)
        btnSaveSettings = findViewById(R.id.btnSaveSettings)
        btnTutorial = findViewById(R.id.btnTutorial)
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
        navWebsite.setOnClickListener { selectTab(0) }
        navAccount.setOnClickListener { selectTab(1) }
        navListener.setOnClickListener { selectTab(2) }
        navSettings.setOnClickListener { selectTab(3) }
        // Bar tanpa ruang: muat ulang dashboard lewat tekan lama tab Website.
        navWebsite.setOnLongClickListener {
            reloadWeb()
            Toast.makeText(this, "Memuat ulang dashboard...", Toast.LENGTH_SHORT).show()
            true
        }
        btnRefreshAccount.setOnClickListener { refreshAccount() }
        btnLogoutAccount.setOnClickListener { confirmLogout() }
        btnOpenWeb.setOnClickListener { openWeb() }
        btnAccess.setOnClickListener { openNotificationAccess() }
        btnTest.setOnClickListener { sendTest() }
        btnKeepAlive.setOnClickListener { startKeepAlive() }
        btnBattery.setOnClickListener { requestBatteryOptimization() }
        btnSaveSettings.setOnClickListener { saveSettings() }
        btnTutorial.setOnClickListener { showTutorial(false) }
        btnLogout.setOnClickListener { confirmLogout() }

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

        setupWebView()

        if (!prefs.getBoolean("onboarded", false)) {
            showTutorial(true)
        } else {
            routeAfterOnboarding()
        }
        // Cek update APK di GitHub Releases setiap app dibuka.
        UpdateManager.check(this)
    }

    override fun onResume() {
        super.onResume()
        if (::screenPermissions.isInitialized && screenPermissions.visibility == View.VISIBLE) {
            refreshPermissions()
        }
        if (::appRoot.isInitialized && appRoot.visibility == View.VISIBLE) {
            if (currentTab == 1) refreshAccount()
            if (currentTab == 2) refreshListenerStatus()
            val token = ListenerApi.token(this)
            if (token.isNotEmpty()) KeepAliveService.start(this)
        }
        // Lanjutkan update bila izin install baru saja diberikan.
        UpdateManager.resumePending(this)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 1001 && ::screenPermissions.isInitialized && screenPermissions.visibility == View.VISIBLE) {
            refreshPermissions()
        }
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            try {
                webView.stopLoading()
                webView.destroy()
            } catch (_: Exception) {
            }
        }
        super.onDestroy()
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
            if (currentTab == 0 && webView.canGoBack()) {
                webView.goBack()
                return
            }
            if (currentTab != 0) {
                selectTab(0)
                return
            }
        }
        @Suppress("DEPRECATION")
        super.onBackPressed()
    }

    /* ---------- WebView (front dashboard XelPay) ---------- */

    private fun setupWebView() {
        try {
            CookieManager.getInstance().setAcceptCookie(true)
        } catch (_: Exception) {
        }
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        }
        webView.setBackgroundColor(Color.parseColor("#F4FAFF"))

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (newProgress < 100) {
                    webProgress.visibility = View.VISIBLE
                    webProgress.progress = newProgress
                } else {
                    webProgress.visibility = View.GONE
                }
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                webProgress.visibility = View.VISIBLE
                webProgress.progress = 0
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                webProgress.visibility = View.GONE
                webLoading = false
                try {
                    CookieManager.getInstance().flush()
                } catch (_: Exception) {
                }
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith("http://") || url.startsWith("https://")) return false
                openExternal(url)
                return true
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: android.webkit.WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    webProgress.visibility = View.GONE
                    webLoading = false
                    Toast.makeText(this@MainActivity, "Gagal memuat halaman. Cek koneksi atau URL server.", Toast.LENGTH_LONG).show()
                }
            }
        }

        webView.setDownloadListener(DownloadListener { url, _, _, _, _ ->
            openExternal(url)
        })
    }

    private fun openExternal(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: Exception) {
            Toast.makeText(this, "Tidak bisa membuka tautan.", Toast.LENGTH_SHORT).show()
        }
    }

    /** Muat dashboard web dengan tautan login otomatis (tanpa login ulang). */
    private fun loadWeb() {
        if (webLoading) return
        val token = ListenerApi.token(this)
        val base = ListenerApi.baseUrl(this)
        if (token.isEmpty() || base.isEmpty()) {
            showLogin()
            return
        }
        webLoading = true
        webLoaded = true
        webProgress.visibility = View.VISIBLE
        webProgress.progress = 0
        thread {
            val result = ListenerApi.fetchAccount(this)
            val url = result.webLoginUrl ?: (base + "/dashboard")
            runOnUiThread {
                if (isFinishing) return@runOnUiThread
                webView.loadUrl(url)
            }
        }
    }

    private fun reloadWeb() {
        if (webLoaded && !webView.url.isNullOrEmpty() && webView.url != "about:blank") {
            webView.reload()
        } else {
            webLoading = false
            loadWeb()
        }
    }

    /* ---------- Tutorial & izin wajib ---------- */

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
        return try {
            packageManager.canRequestPackageInstalls()
        } catch (_: Exception) {
            false
        }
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
        tvPermissionHint.text = if (allGranted) {
            "Semua izin aktif. Ketuk tombol di atas untuk mulai."
        } else {
            "Selesaikan keempat izin di atas untuk melanjutkan."
        }
    }

    private fun stylePermission(status: TextView, button: Button, granted: Boolean, okText: String, actionText: String) {
        status.text = "Status: " + if (granted) okText else "Belum aktif"
        status.setTextColor(Color.parseColor(if (granted) "#059669" else "#DC2626"))
        button.isEnabled = !granted
        button.alpha = if (granted) 0.5f else 1f
        button.text = if (granted) "Sudah Aktif" else actionText
    }

    private fun requestInstallPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            refreshPermissions()
            return
        }
        try {
            startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
        } catch (_: Exception) {
            Toast.makeText(this, "Tidak bisa membuka pengaturan izin install.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun completeOnboarding() {
        val allGranted = notifPermissionGranted() && hasNotificationAccess() &&
            isBatteryOptimizationIgnored() && installPermissionGranted()
        if (!allGranted) {
            refreshPermissions()
            Toast.makeText(this, "Selesaikan semua izin dulu.", Toast.LENGTH_LONG).show()
            return
        }
        ListenerApi.prefs(this).edit().putBoolean("onboarded", true).apply()
        KeepAliveService.start(this)
        screenPermissions.visibility = View.GONE
        routeAfterOnboarding()
    }

    private fun routeAfterOnboarding() {
        if (ListenerApi.token(this).isEmpty()) {
            showLogin()
        } else {
            showApp()
            KeepAliveService.start(this)
        }
    }

    /* ---------- Navigasi layar ---------- */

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
        screenWeb.visibility = if (index == 0) View.VISIBLE else View.GONE
        screenAccount.visibility = if (index == 1) View.VISIBLE else View.GONE
        screenListener.visibility = if (index == 2) View.VISIBLE else View.GONE
        screenSettings.visibility = if (index == 3) View.VISIBLE else View.GONE

        val active = Color.parseColor("#0284C7")
        val normal = Color.parseColor("#5B7894")

        // Tombol Website selalu tampil sebagai tombol di paling kiri.
        navWebsite.setTextColor(active)
        navWebsite.setTypeface(null, if (index == 0) Typeface.BOLD else Typeface.NORMAL)
        navWebsite.setBackgroundResource(R.drawable.bg_nav_active)
        styleNav(navAccount, index == 1, active, normal)
        styleNav(navListener, index == 2, active, normal)
        styleNav(navSettings, index == 3, active, normal)

        if (index == 0) {
            if (!webLoaded) loadWeb()
        }
        if (index == 1) refreshAccount()
        if (index == 2) refreshListenerStatus()
    }

    private fun styleNav(view: TextView, active: Boolean, activeColor: Int, normalColor: Int) {
        view.setTextColor(if (active) activeColor else normalColor)
        view.setTypeface(null, if (active) Typeface.BOLD else Typeface.NORMAL)
        view.setBackgroundResource(if (active) R.drawable.bg_nav_active else 0)
    }

    /* ---------- Tab Akun ---------- */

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

    private fun formatAccount(a: org.json.JSONObject, qrisReady: Boolean): String {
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
                openExternal(url)
            }
        }
    }

    /* ---------- Login ---------- */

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
                    // Akun baru: bersihkan sesi web lama di WebView.
                    clearWebSession()
                    Toast.makeText(this, "Login berhasil.", Toast.LENGTH_SHORT).show()
                    showApp()
                    KeepAliveService.start(this)
                } else {
                    Toast.makeText(this, "Login gagal: ${result.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun clearWebSession() {
        webLoaded = false
        webLoading = false
        try {
            webView.stopLoading()
            webView.loadUrl("about:blank")
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
        } catch (_: Exception) {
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
                "Tes XelPay",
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
        // Server atau token berubah: muat ulang dashboard di tab Beranda.
        clearWebSession()
        etUrl.setText(url)
        etEmail.setText(email)
        tvSettingsMsg.text = "Pengaturan disimpan."
        Toast.makeText(this, "Pengaturan disimpan.", Toast.LENGTH_SHORT).show()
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
                tvAccount.text = ""
                tvSettingsMsg.text = ""
                selectTab(0)
                clearWebSession()
                showLogin()
            }
            .setNegativeButton("Batal", null)
            .show()
    }
}
