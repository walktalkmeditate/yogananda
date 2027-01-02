package app.yogananda.altar

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

private const val CLICK_MS = 12L

/**
 * The beads of a mala, as a thumb feels them. They are what the page is for, and no answer to a key or a button. So they are felt
 * too where somebody has turned off those.
 */
object Beads {
    fun feel(context: Context, what: String) {
        val effect = when (what) {
            "bead" -> ready(VibrationEffect.EFFECT_CLICK) ?: VibrationEffect.createOneShot(CLICK_MS, VibrationEffect.DEFAULT_AMPLITUDE)
            "last" -> ready(VibrationEffect.EFFECT_DOUBLE_CLICK) ?: VibrationEffect.createWaveform(longArrayOf(0, CLICK_MS, 80, CLICK_MS), -1)
            "guru" -> VibrationEffect.createWaveform(longArrayOf(0, 32, 20, 150, 40, 30), intArrayOf(0, 255, 90, 0, 220, 70), -1)
            else -> return
        }
        val motor = motorOf(context)
        if (Build.VERSION.SDK_INT >= 33) {
            motor.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA))
        } else {
            @Suppress("DEPRECATION")
            motor.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
        }
    }

    /** One that the phone's maker has made for its own motor. */
    private fun ready(effect: Int): VibrationEffect? = if (Build.VERSION.SDK_INT >= 29) VibrationEffect.createPredefined(effect) else null

    private fun motorOf(context: Context): Vibrator =
        if (Build.VERSION.SDK_INT >= 31) {
            context.getSystemService(VibratorManager::class.java).defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }
}
