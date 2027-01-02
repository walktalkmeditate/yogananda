package app.yogananda.altar

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Build
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils

/** Where the lamp stands in the picture, where the stone beside it begins, and the cloth under it, as shares of the whole. */
private const val LAMP = 0.25f
private const val STONE = 0.415f
private const val CLOTH = 0.865f
/** One that is less wide than this, in its own heights, has no room for words. */
private const val WIDE = 1.55f
/** In dp. */
private const val EDGE = 14f
private const val ROUND = 20f
private const val GAP = 5f
private val WORDS = listOf(18f, 17f, 16f, 15f, 14f, 13f, 12f, 11f, 10f, 9f)
private const val SMALL = 11f

/** The lamp on the home screen, as an iPhone shows it: apps/phone/ios/App/Incense draws the other one. */
class LampPicture(private val context: Context, private val picture: String, private val isLit: Boolean, private val line: Line?) {
    /** How many points are drawn for each of the page's. */
    var dp = context.resources.displayMetrics.density
    private val whole by lazy { context.assets.open("public/lamp/$picture-${if (isLit) "lit" else "dark"}.jpg").use(BitmapFactory::decodeStream) }
    private val typeface by lazy { Typeface.createFromAsset(context.assets, "public/lamp/words.ttf") }

    val inWords: String
        get() = listOfNotNull(context.getString(if (isLit) R.string.the_lamp_burns else R.string.the_lamp_waits), line?.says, line?.who).joinToString(" ")

    /** In dp. */
    fun draw(wide: Float, high: Float): Bitmap {
        val (w, h) = (wide * dp) to (high * dp)
        val drawn = Bitmap.createBitmap(w.toInt(), h.toInt(), Bitmap.Config.ARGB_8888)
        val on = Canvas(drawn)
        val hasWords = wide / high >= WIDE
        val larger = maxOf(h / whole.height, w / whole.width)
        val left = if (hasWords) 0f else (whole.width * larger * LAMP - w / 2).coerceIn(0f, whole.width * larger - w)
        val shown = BitmapShader(whole, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
        shown.setLocalMatrix(Matrix().apply {
            setScale(larger, larger)
            postTranslate(-left, h - whole.height * larger)
        })
        val round = if (Build.VERSION.SDK_INT >= 31) context.resources.getDimension(android.R.dimen.system_app_widget_background_radius) else ROUND * dp
        on.drawRoundRect(0f, 0f, w, h, round, round, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { shader = shown })
        if (hasWords && line != null) write(on, line, w, h, larger)
        return drawn
    }

    private fun write(on: Canvas, line: Line, w: Float, h: Float, larger: Float) {
        val from = whole.width * larger * STONE
        val across = (w - from - EDGE * dp).toInt()
        val cloth = h - whole.height * larger * (1 - CLOTH)
        val room = cloth - EDGE * dp * 1.5f
        val source = listOf(line.who to 255, line.from to 190).map { (words, strength) -> set(words, SMALL, across, strength, lines = 1) }
        val below = source.sumOf { it.height } + GAP * dp
        val says = WORDS.asSequence().map { set(line.says, it, across) }.firstOrNull { it.height + below <= room } ?: asMuchAsFits(line.says, across, room - below)
        on.translate(from, maxOf(EDGE * dp, (cloth - says.height - below) / 2))
        says.draw(on)
        on.translate(0f, says.height + GAP * dp)
        for (one in source) {
            one.draw(on)
            on.translate(0f, one.height.toFloat())
        }
    }

    private fun asMuchAsFits(words: String, across: Int, room: Float): StaticLayout {
        val all = set(words, WORDS.last(), across)
        return set(words, WORDS.last(), across, lines = (room / (all.height / all.lineCount)).toInt().coerceAtLeast(1))
    }

    private fun set(words: String, size: Float, across: Int, strength: Int = 255, lines: Int = Int.MAX_VALUE): StaticLayout {
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = this@LampPicture.typeface
            textSize = size * dp
            color = context.getColor(if (isLit) R.color.words_lit else R.color.words_dark)
            alpha = strength
            setShadowLayer(3 * dp, 0f, dp, 0x8C000000.toInt())
        }
        return StaticLayout.Builder.obtain(words, 0, words.length, paint, across)
            .setIncludePad(false)
            .setMaxLines(lines)
            .setEllipsize(TextUtils.TruncateAt.END)
            .setBreakStrategy(Layout.BREAK_STRATEGY_HIGH_QUALITY)
            .build()
    }
}
