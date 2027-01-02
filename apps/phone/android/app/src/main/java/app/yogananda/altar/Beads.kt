package app.yogananda.altar

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

private const val CLICK_MS = 20L
/** What lies right behind the last bead is felt this much later, once the click has rung out, and for this long. */
private const val BEHIND_MS = 190L
private const val LARGER_MS = 45L
private const val STRONGEST = 255

/**
 * The beads of a mala, as a thumb feels them. They are what the page is for, and no answer to a key or a button. So they are felt
 * too where somebody has turned off those.
 */
object Beads {
    private val later = Handler(Looper.getMainLooper())

    fun feel(context: Context, what: String) {
        /* Whoever tells them quickly feels the next one, and not what was still to come of the last. */
        later.removeCallbacksAndMessages(null)
        when (what) {
            "bead" -> play(context, click())
            "last" -> {
                play(context, click())
                later.postDelayed({ play(context, VibrationEffect.createOneShot(LARGER_MS, STRONGEST)) }, BEHIND_MS)
            }
            "guru" -> play(context, VibrationEffect.createWaveform(longArrayOf(0, 60, 40, 130, 80, 50), intArrayOf(0, STRONGEST, 110, 0, STRONGEST, 100), -1))
        }
    }

    private fun play(context: Context, effect: VibrationEffect) {
        val motor = motorOf(context)
        if (Build.VERSION.SDK_INT >= 33) {
            motor.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA))
        } else {
            @Suppress("DEPRECATION")
            motor.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
        }
    }

    /** The strongest that the phone's maker has made for its own motor. The ordinary one is hardly felt next to an iPhone's. */
    private fun click(): VibrationEffect =
        if (Build.VERSION.SDK_INT >= 29) VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK) else VibrationEffect.createOneShot(CLICK_MS, STRONGEST)

    private fun motorOf(context: Context): Vibrator =
        if (Build.VERSION.SDK_INT >= 31) {
            context.getSystemService(VibratorManager::class.java).defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }
}
