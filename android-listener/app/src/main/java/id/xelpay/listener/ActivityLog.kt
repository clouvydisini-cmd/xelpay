package id.xelpay.listener

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Satu entri aktivitas pembayaran yang terdeteksi. */
data class ActivityEntry(
    val id: String,
    val time: Long,
    val title: String,
    val text: String,
    val packageName: String,
    val amount: Long?,
    val status: String, // "success" | "failed" | "pending"
    val message: String
)

/** Penyimpanan lokal (SharedPreferences) untuk daftar notifikasi pembayaran terdeteksi. */
object ActivityLog {
    private const val PREFS = "xelpay"
    private const val KEY = "activity_log"
    private const val MAX_ENTRIES = 100

    fun add(context: Context, entry: ActivityEntry) {
        val list = load(context).toMutableList()
        list.add(0, entry)
        if (list.size > MAX_ENTRIES) list.subList(MAX_ENTRIES, list.size).clear()
        save(context, list)
    }

    fun load(context: Context): List<ActivityEntry> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY, "[]").orEmpty()
        val result = mutableListOf<ActivityEntry>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                result.add(
                    ActivityEntry(
                        id = o.optString("id"),
                        time = o.optLong("time"),
                        title = o.optString("title"),
                        text = o.optString("text"),
                        packageName = o.optString("package"),
                        amount = if (o.has("amount") && !o.isNull("amount")) o.optLong("amount") else null,
                        status = o.optString("status", "pending"),
                        message = o.optString("message")
                    )
                )
            }
        } catch (_: Exception) {
        }
        return result
    }

    fun clear(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY).apply()
    }

    private fun save(context: Context, list: List<ActivityEntry>) {
        val arr = JSONArray()
        for (e in list) {
            arr.put(
                JSONObject().apply {
                    put("id", e.id)
                    put("time", e.time)
                    put("title", e.title)
                    put("text", e.text)
                    put("package", e.packageName)
                    if (e.amount != null) put("amount", e.amount) else put("amount", JSONObject.NULL)
                    put("status", e.status)
                    put("message", e.message)
                }
            )
        }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, arr.toString()).apply()
    }

    fun formatTime(time: Long): String {
        return try {
            SimpleDateFormat("dd MMM yyyy HH:mm:ss", Locale.getDefault()).format(Date(time))
        } catch (_: Exception) {
            time.toString()
        }
    }
}