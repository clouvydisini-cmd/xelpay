package id.xelpay.listener

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class SendResult(val ok: Boolean, val message: String)
data class LoginResult(val ok: Boolean, val token: String?, val message: String)
data class AccountResult(
    val ok: Boolean,
    val account: JSONObject?,
    val webLoginUrl: String?,
    val qrisReady: Boolean,
    val provider: String,
    val message: String
)

/** Klien HTTP kecil untuk login akun, info akun, dan mengirim notifikasi ke XelPay. */
object ListenerApi {
    private const val PREFS = "xelpay"

    fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun baseUrl(context: Context): String =
        prefs(context).getString("url", "").orEmpty().trim().trimEnd('/')

    fun token(context: Context): String =
        prefs(context).getString("token", "").orEmpty().trim()

    /** Penyedia pembayaran pilihan user: "gopay" atau "dana". */
    fun provider(context: Context): String {
        val value = prefs(context).getString("provider", "gopay").orEmpty().trim().lowercase()
        return if (value == "dana") "dana" else "gopay"
    }

    private fun request(
        method: String,
        urlStr: String,
        payload: JSONObject?,
        token: String?
    ): Pair<Int, String> {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 10_000
                readTimeout = 15_000
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                if (!token.isNullOrBlank()) setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("User-Agent", "XelPay-Listener-Android/3.0")
                if (payload != null) {
                    doOutput = true
                }
            }
            if (payload != null) {
                conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            return code to body
        } finally {
            conn?.disconnect()
        }
    }

    /** Login dengan akun web XelPay; server mengembalikan token listener (XEL:...). */
    fun login(base: String, email: String, password: String): LoginResult {
        val cleanBase = base.trim().trimEnd('/')
        if (cleanBase.isEmpty()) return LoginResult(false, null, "URL server belum diisi.")
        return try {
            val payload = JSONObject().apply {
                put("email", email)
                put("password", password)
            }
            val (code, body) = request("POST", "$cleanBase/api/listener/login", payload, null)
            val json = try {
                JSONObject(body)
            } catch (_: Exception) {
                null
            }
            if (code in 200..299 && json?.optString("token")?.isNotEmpty() == true) {
                LoginResult(true, json.optString("token"), "Login berhasil.")
            } else {
                val message = json?.optString("error")?.takeIf { it.isNotEmpty() } ?: "HTTP $code"
                LoginResult(false, null, message)
            }
        } catch (e: Exception) {
            LoginResult(false, null, e.message ?: "Gagal terhubung ke server.")
        }
    }

    /** Ambil info akun + tautan buka web tanpa login ulang. */
    fun fetchAccount(context: Context): AccountResult {
        val base = baseUrl(context)
        val token = token(context)
        if (base.isEmpty() || token.isEmpty()) {
            return AccountResult(false, null, null, false, provider(context), "Belum login.")
        }
        return try {
            val (code, body) = request("GET", "$base/api/listener/account", null, token)
            val json = try {
                JSONObject(body)
            } catch (_: Exception) {
                null
            }
            val account = json?.optJSONObject("account")
            if (code in 200..299 && account != null) {
                val providerValue = json.optString("payment_provider").ifEmpty {
                    account.optString("payment_provider")
                }
                AccountResult(
                    true,
                    account,
                    json.optString("web_login_url").takeIf { it.isNotEmpty() },
                    json.optBoolean("qris_ready"),
                    if (providerValue == "dana") "dana" else "gopay",
                    "ok"
                )
            } else {
                val message = json?.optString("error")?.takeIf { it.isNotEmpty() } ?: "HTTP $code"
                AccountResult(false, null, null, false, provider(context), message)
            }
        } catch (e: Exception) {
            AccountResult(false, null, null, false, provider(context), e.message ?: "Gagal terhubung ke server.")
        }
    }

    fun sendNotification(
        context: Context,
        title: String?,
        text: String,
        amount: Long?,
        packageName: String?
    ): SendResult {
        val base = baseUrl(context)
        val token = token(context)
        if (base.isEmpty() || token.isEmpty()) {
            return SendResult(false, "URL server atau token belum diatur.")
        }

        val payload = JSONObject().apply {
            put("text", text)
            if (!title.isNullOrBlank()) put("title", title)
            if (amount != null) put("amount", amount)
            if (!packageName.isNullOrBlank()) put("package", packageName)
        }

        return try {
            val (code, body) = request("POST", "$base/api/listener/notifications", payload, token)
            if (code in 200..299) {
                SendResult(true, body.ifBlank { "ok" })
            } else {
                SendResult(false, "HTTP $code: $body")
            }
        } catch (e: Exception) {
            SendResult(false, e.message ?: "Gagal mengirim.")
        }
    }
}
