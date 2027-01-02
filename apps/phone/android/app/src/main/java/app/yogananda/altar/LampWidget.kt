package app.yogananda.altar

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.widget.RemoteViews
import java.time.LocalDateTime
import java.time.ZoneId

private const val CHANGES = "app.yogananda.altar.LAMP_CHANGES"
private const val LATER_MS = 10 * 60_000L
/** Touched, it leads to the altar of five, and if nobody has lit that yet today, lights it. */
private const val WAY = "/#light"

/** The brass lamp of the altar of five on the home screen: dark until somebody lights it, and burning until morning. */
class LampWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = show(context)

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) = show(context)

    /** The time has come, or the clock was set to another. */
    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action in listOf(CHANGES, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED)) show(context)
    }

    companion object {
        fun show(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, LampWidget::class.java))
            if (ids.isEmpty()) return
            val now = LocalDateTime.now()
            val lamp = Lamp.of(context)
            val picture = LampPicture(context, lamp.pictureAt(now), lamp.burnsAt(now), Lamp.lineOn(context, now))
            for (id in ids) manager.updateAppWidget(id, inEverySize(context, picture, manager.getAppWidgetOptions(id)))
            wakeAt(context, lamp.changesAfter(now))
        }

        private fun inEverySize(context: Context, picture: LampPicture, options: Bundle): RemoteViews {
            @Suppress("DEPRECATION")
            val sizes = if (Build.VERSION.SDK_INT >= 31) options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES) else null
            if (Build.VERSION.SDK_INT >= 31 && !sizes.isNullOrEmpty()) return RemoteViews(sizes.associateWith { view(context, picture, it.width, it.height) })
            fun option(name: String, otherwise: Int) = options.getInt(name).takeIf { it > 0 } ?: otherwise
            return view(context, picture, option(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250).toFloat(), option(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 120).toFloat())
        }

        private fun view(context: Context, picture: LampPicture, wide: Float, high: Float) = RemoteViews(context.packageName, R.layout.lamp).apply {
            setImageViewBitmap(R.id.lamp, picture.draw(wide, high))
            setContentDescription(R.id.lamp, picture.inWords)
            val open = Intent(context, MainActivity::class.java).putExtra(MainActivity.OPENS, WAY).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            setOnClickPendingIntent(R.id.lamp, PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        }

        /** Without waking the phone, and not to the minute: it is enough if the lamp is right once somebody looks. */
        private fun wakeAt(context: Context, next: LocalDateTime) {
            val changes = PendingIntent.getBroadcast(context, 0, Intent(context, LampWidget::class.java).setAction(CHANGES), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            context.getSystemService(AlarmManager::class.java).setWindow(AlarmManager.RTC, next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(), LATER_MS, changes)
        }
    }
}
