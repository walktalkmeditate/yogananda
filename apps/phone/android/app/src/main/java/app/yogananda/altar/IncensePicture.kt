package app.yogananda.altar

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import kotlin.math.sin

/** The stick of incense over its boat of brass, as an iPhone shows it on the lock screen: apps/phone/ios/App/Incense draws the other one. */
class IncensePicture(private val context: Context) {
    private val brass get() = context.getColor(R.color.brass)
    private val darkBrass get() = context.getColor(R.color.dark_brass)
    private val ember get() = context.getColor(R.color.flame)

    private fun painted(color: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }
    private fun brassy(top: Float, bottom: Float) = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = LinearGradient(0f, top, 0f, bottom, brass, darkBrass, Shader.TileMode.CLAMP) }

    /** How much of it is left, and how much is left when the ember comes to each bell, 0 to 1. */
    fun draw(left: Float, bells: List<Float>): Bitmap {
        val picture = Bitmap.createBitmap(WIDE, HIGH, Bitmap.Config.ARGB_8888)
        val on = Canvas(picture)
        val long = WIDE - 2 * EDGE
        fun at(share: Float) = EDGE + long * share

        if (left > 0) {
            val tip = at(left)
            on.drawCircle(tip, STICK_AT, GLOW, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = RadialGradient(tip, STICK_AT, GLOW, ember and 0x66FFFFFF, ember and 0x00FFFFFF, Shader.TileMode.CLAMP) })
            on.drawRoundRect(EDGE, STICK_AT - THIN, tip, STICK_AT + THIN, THIN, THIN, painted(context.getColor(R.color.incense)))
            on.drawRoundRect(maxOf(EDGE, tip - EMBER), STICK_AT - THIN, tip, STICK_AT + THIN, THIN, THIN, painted(ember))
        } else {
            drawAshes(on, long)
        }
        for (share in bells) {
            val x = maxOf(EDGE + BELL, at(share))
            if (share < left) hang(on, x) else lay(on, x)
        }
        on.drawPath(boat(), brassy(BOAT_AT, HIGH.toFloat()))
        return picture
    }

    private fun hang(on: Canvas, x: Float) {
        on.drawRect(x - 1.5f, STICK_AT - 2 * THIN, x + 1.5f, STICK_AT + CORD, painted(context.getColor(R.color.cord)))
        on.save()
        on.translate(x, STICK_AT + CORD)
        on.drawPath(BELL_SHAPE, brassy(0f, 2 * BELL))
        on.restore()
    }

    /** Its thread has burned through, and it lies in the boat. */
    private fun lay(on: Canvas, x: Float) {
        on.save()
        on.translate(x + BELL, BOAT_AT - BELL * 0.75f)
        on.rotate(82f)
        on.drawPath(BELL_SHAPE, brassy(0f, 2 * BELL))
        on.restore()
    }

    private fun drawAshes(on: Canvas, long: Float) {
        for (i in 0..ASHES) {
            val along = i.toFloat() / ASHES
            val high = 5 + 4 * sin(along * 23) * sin(along * 7.3f)
            val x = EDGE + 50 + along * (long - 100)
            on.drawOval(x - 20, BOAT_AT - high, x + 20, BOAT_AT + high, painted(context.getColor(R.color.ash)))
        }
    }

    private fun boat() = Path().apply {
        val (left, right, high) = Triple(EDGE, WIDE - EDGE, HIGH - BOAT_AT)
        moveTo(left, BOAT_AT)
        lineTo(right, BOAT_AT)
        cubicTo(right - 10, BOAT_AT + high * 0.7f, right - 30, HIGH.toFloat(), right - 70, HIGH.toFloat())
        lineTo(left + 70, HIGH.toFloat())
        cubicTo(left + 30, HIGH.toFloat(), left + 10, BOAT_AT + high * 0.7f, left, BOAT_AT)
        close()
    }

    private companion object {
        const val WIDE = 880
        const val HIGH = 126
        const val EDGE = 16f
        const val STICK_AT = 20f
        const val THIN = 4.5f
        const val EMBER = 20f
        const val GLOW = 20f
        const val CORD = 20f
        const val BELL = 20f
        const val BOAT_AT = 102f
        const val ASHES = 40

        /** Hung by its top, at 0. */
        val BELL_SHAPE = Path().apply {
            moveTo(0f, 0f)
            cubicTo(-BELL * 0.5f, 0f, -BELL * 0.6f, BELL * 0.44f, -BELL * 0.6f, BELL)
            cubicTo(-BELL * 0.6f, BELL * 1.36f, -BELL * 0.8f, BELL * 1.52f, -BELL, BELL * 1.68f)
            lineTo(BELL, BELL * 1.68f)
            cubicTo(BELL * 0.8f, BELL * 1.52f, BELL * 0.6f, BELL * 1.36f, BELL * 0.6f, BELL)
            cubicTo(BELL * 0.6f, BELL * 0.44f, BELL * 0.5f, 0f, 0f, 0f)
            addOval(-BELL * 0.24f, BELL * 1.6f, BELL * 0.24f, BELL * 2f, Path.Direction.CW)
        }
    }
}
