package app.yogananda.altar

import android.content.Context
import java.time.LocalDateTime
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject

private const val LAMP = "lamp"
/** Before the altar was ever opened, nobody knows where the sun is. */
private val BY_DAY = 7..17

/** A line of the year, as the site wrote it down for the apps. */
class Line(val who: String, val says: String, val from: String)

/** The lamp on the home screen, as the altar last told of it: until when it burns, if it was lit, and the light it stands in through the day. */
class Lamp private constructor(private val told: JSONObject) {
    private val until: LocalDateTime? = told.optString("until").ifEmpty { null }?.let(LocalDateTime::parse)
    private val light: List<Pair<Int, String>> = told.optJSONArray("light").orEmpty().map { it.getInt("minute") to it.getString("picture") }

    fun burnsAt(now: LocalDateTime): Boolean = until != null && now < until

    fun pictureAt(now: LocalDateTime): String = light.lastOrNull { (minute, _) -> minute <= now.hour * 60 + now.minute }?.second ?: if (now.hour in BY_DAY) "9" else "20.5"

    /** When it next looks different: with the light, with the line at midnight, or when it goes out. */
    fun changesAfter(now: LocalDateTime): LocalDateTime {
        val today = now.toLocalDate().atStartOfDay()
        val minutes = light.map { (minute, _) -> today.plusMinutes(minute.toLong()) }
        return (minutes + listOfNotNull(until, today.plusDays(1))).filter { it > now }.min()
    }

    companion object {
        private fun kept(context: Context) = context.getSharedPreferences(LAMP, Context.MODE_PRIVATE)

        fun of(context: Context) = Lamp(JSONObject(kept(context).getString(LAMP, null) ?: "{}"))

        /** Keeps it, and says whether anything about it is new. */
        fun keep(context: Context, until: String?, light: JSONArray): Boolean {
            val told = JSONObject().put("light", light).apply { if (until != null) put("until", until) }.toString()
            if (kept(context).getString(LAMP, null) == told) return false
            kept(context).edit().putString(LAMP, told).apply()
            return true
        }

        fun lineOn(context: Context, now: LocalDateTime): Line? {
            val day = "%02d-%02d".format(Locale.ROOT, now.monthValue, now.dayOfMonth)
            val lines = JSONArray(context.assets.open("public/lines.json").bufferedReader().use { it.readText() })
            return lines.orEmpty().firstOrNull { it.getString("day") == day }?.let { Line(it.getString("who"), it.getString("says"), it.getString("from")) }
        }

        private fun JSONArray?.orEmpty(): List<JSONObject> = if (this == null) emptyList() else List(length(), ::getJSONObject)
    }
}
