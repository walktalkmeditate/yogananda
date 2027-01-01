package app.yogananda.altar

import android.content.pm.ActivityInfo
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject

private const val MINUTE_MS = 60_000

/** Answers what the site asks of the phone. `phone.js` is the other side of it. What a browser on Android can do by itself isn't here. */
@CapacitorPlugin(name = "Phone")
class PhonePlugin : Plugin() {
    /** A new page is there. Whatever the one before it wanted is over. */
    @PluginMethod
    fun begin(call: PluginCall) = onScreen(call) {
        stayOn(false)
        fillIt(false)
        turnIt(false)
    }

    /** Keeps the screen on, for as long as somebody sits before it. */
    @PluginMethod
    fun awake(call: PluginCall) = onScreen(call) { stayOn(call.isOn) }

    @PluginMethod
    fun fill(call: PluginCall) = onScreen(call) { fillIt(call.isOn) }

    @PluginMethod
    fun turn(call: PluginCall) = onScreen(call) { turnIt(call.isOn) }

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

    private fun turnIt(onItsSide: Boolean) {
        activity.requestedOrientation = if (onItsSide) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }
}
