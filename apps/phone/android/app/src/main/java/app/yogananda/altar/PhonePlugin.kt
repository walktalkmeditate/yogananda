package app.yogananda.altar

import android.content.Intent
import android.content.pm.ActivityInfo
import android.util.Base64
import android.view.WindowManager
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException
import org.json.JSONArray
import org.json.JSONObject

private const val MINUTE_MS = 60_000

/** Answers what the site asks of the phone. `phone.js` is the other side of it. What a browser on Android can do by itself isn't here. */
@CapacitorPlugin(name = "Phone")
class PhonePlugin : Plugin() {
    override fun load() {
        ListeningService.tellThePage = { deed, to -> bridge.triggerWindowJSEvent("phonehears", JSONObject().put("deed", deed).apply { if (to != null) put("to", to) }.toString()) }
    }

    /** A new page is there. Whatever the one before it wanted is over. */
    @PluginMethod
    fun begin(call: PluginCall) = onScreen(call) {
        stayOn(false)
        fillIt(false)
        turnIt(false)
        layKeyboard(false)
        ListeningService.end()
    }

    /** Keeps the screen on, for as long as somebody sits before it. */
    @PluginMethod
    fun awake(call: PluginCall) = onScreen(call) { stayOn(call.isOn) }

    @PluginMethod
    fun fill(call: PluginCall) = onScreen(call) { fillIt(call.isOn) }

    @PluginMethod
    fun turn(call: PluginCall) = onScreen(call) { turnIt(call.isOn) }

    /** The keyboard lies over the page, or the page makes room for it. */
    @PluginMethod
    fun keyboard(call: PluginCall) = onScreen(call) { layKeyboard(call.isOn) }

    /** The lamp on the home screen is as it is on the altar. */
    @PluginMethod
    fun lamp(call: PluginCall) {
        val light = call.getArray("light") ?: return call.reject("In what light?")
        if (Lamp.keep(context, call.getString("until"), light)) LampWidget.show(context)
        call.resolve()
    }

    /** A thumb lies on the beads of a mala. The motor of an Android phone needs no waking. */
    @PluginMethod
    fun touched(call: PluginCall) = call.resolve()

    /** Felt even on a silenced phone, where a page can't do that by itself. */
    @PluginMethod
    fun feel(call: PluginCall) {
        call.getString("what")?.let { Beads.feel(context, it) }
        call.resolve()
    }

    /** Keeps a sitting to its end, whatever page is open. */
    @PluginMethod
    fun sit(call: PluginCall) {
        val at = call.number("at") ?: return call.reject("When?")
        val minutes = call.number("minutes") ?: return call.reject("For how long?")
        val bells = call.getArray("bells")?.toList<JSONObject>().orEmpty()
        SittingService.begin(context, at.toLong(), (minutes * MINUTE_MS).toLong(), bells.map { (it.getDouble("at") * 1000).toLong() to it.getString("ring") })
        call.resolve()
    }

    @PluginMethod
    fun rise(call: PluginCall) {
        SittingService.rise(context)
        call.resolve()
    }

    /** What the page plays now, or lets rest, to be shown wherever that is done. Without a title it is over. */
    @PluginMethod
    fun listen(call: PluginCall) = onScreen(call) {
        val title = call.getString("title") ?: return@onScreen ListeningService.end()
        val seconds = { name: String -> ((call.number(name) ?: 0.0) * 1000).toLong() }
        ListeningService.show(
            context,
            Heard(title, call.getString("from").orEmpty(), call.getBoolean("isHeard", false) == true, seconds("at"), seconds("long"), (call.number("speed") ?: 1.0).toFloat()),
        )
    }

    @PluginMethod
    fun recordings(call: PluginCall) {
        val all = Recordings(context).all().map { JSONObject().put("address", it.address).put("made", it.made).put("share", it.share).put("file", it.file.path) }
        call.resolve(JSObject().put("all", JSONArray(all)))
    }

    /** Fetches a chapter to be kept, and answers before it has come. */
    @PluginMethod
    fun fetchRecording(call: PluginCall) {
        try {
            Recordings(context).fetch(call.getString("address").orEmpty(), call.getString("made").orEmpty(), call.getString("from").orEmpty())
            call.resolve()
        } catch (why: IllegalArgumentException) {
            call.reject("That is no recording", why)
        }
    }

    @PluginMethod
    fun letGoOf(call: PluginCall) {
        Recordings(context).letGo(call.getString("address").orEmpty())
        call.resolve()
    }

    @PluginMethod
    fun spares(call: PluginCall) = call.resolve(JSObject().put("spares", JSONArray(listOfNotNull(Spare.kept(context)))))

    @PluginMethod
    fun keepSpare(call: PluginCall) {
        val spare = call.getString("spare") ?: return call.reject("A spare of what?")
        try {
            Spare.keep(context, spare)
            call.resolve()
        } catch (why: IOException) {
            call.reject("It couldn't be written", why)
        }
    }

    /** Offers words or files to whatever somebody shares with. Android doesn't tell whether they did. */
    @PluginMethod
    fun share(call: PluginCall) {
        val files = call.getArray("files")?.toList<JSONObject>().orEmpty().map { file ->
            val shared = File(context.cacheDir, "shared/${File(file.getString("name")).name}").apply { parentFile?.mkdirs() }
            shared.writeBytes(Base64.decode(file.getString("data"), Base64.DEFAULT))
            FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", shared) to file.getString("type")
        }
        val words = listOf("text", "url").mapNotNull { call.getString(it)?.ifEmpty { null } }.joinToString("\n")
        val offer = Intent(if (files.size > 1) Intent.ACTION_SEND_MULTIPLE else Intent.ACTION_SEND).apply {
            type = files.firstOrNull()?.second ?: "text/plain"
            call.getString("title")?.ifEmpty { null }?.let { putExtra(Intent.EXTRA_SUBJECT, it) }
            if (words.isNotEmpty()) putExtra(Intent.EXTRA_TEXT, words)
            if (files.size == 1) putExtra(Intent.EXTRA_STREAM, files[0].first)
            if (files.size > 1) putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(files.map { it.first }))
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        activity.startActivity(Intent.createChooser(offer, null))
        call.resolve(JSObject().put("isDone", true))
    }

    /** Asks where to keep a file, and keeps it there. */
    @PluginMethod
    fun save(call: PluginCall) {
        val place = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"))
        startActivityForResult(call, place, "keep")
    }

    @ActivityCallback
    private fun keep(call: PluginCall?, chosen: ActivityResult) {
        if (call == null) return
        val to = chosen.data?.data ?: return call.resolve(JSObject().put("isDone", false))
        try {
            context.contentResolver.openOutputStream(to)!!.use { it.write(Base64.decode(call.getString("data"), Base64.DEFAULT)) }
            call.resolve(JSObject().put("isDone", true))
        } catch (why: IOException) {
            call.reject("It couldn't be written", why)
        }
    }

    /** Whole or not. `getDouble` gives nothing for a whole number that is as large as a date. */
    private fun PluginCall.number(name: String): Double? = data.optDouble(name).takeUnless { it.isNaN() }

    private val PluginCall.isOn: Boolean get() = getBoolean("on", false) == true

    private fun onScreen(call: PluginCall, work: () -> Unit) = activity.runOnUiThread {
        work()
        call.resolve()
    }

    private fun stayOn(on: Boolean) {
        val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        if (on) activity.window.addFlags(flag) else activity.window.clearFlags(flag)
    }

    private fun fillIt(on: Boolean) {
        val bars = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
        bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (on) bars.hide(WindowInsetsCompat.Type.systemBars()) else bars.show(WindowInsetsCompat.Type.systemBars())
    }

    private fun layKeyboard(over: Boolean) =
        activity.window.setSoftInputMode(if (over) WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING else WindowManager.LayoutParams.SOFT_INPUT_ADJUST_UNSPECIFIED)

    private fun turnIt(onItsSide: Boolean) {
        activity.requestedOrientation = if (onItsSide) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }
}
