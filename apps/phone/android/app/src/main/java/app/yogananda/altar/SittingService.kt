package app.yogananda.altar

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationCompat.ProgressStyle
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.graphics.drawable.IconCompat
import kotlin.math.roundToInt

/** Keeps a sitting to its end, however dark the screen is: it rings the bells, and burns the incense on the lock screen. If the phone stops it, an alarm begins it again. */
class SittingService : Service() {
    /** Each bell rings so many milliseconds after the incense was lit. */
    private class Sitting(val lit: Long, val long: Long, val moments: LongArray, val rings: Array<String>) {
        val out get() = lit + long

        constructor(intent: Intent) : this(
            intent.getLongExtra(LIT, 0),
            intent.getLongExtra(LONG, 0),
            intent.getLongArrayExtra(MOMENTS) ?: longArrayOf(),
            intent.getStringArrayExtra(RINGS) ?: arrayOf(),
        )
    }

    private val clock = Handler(Looper.getMainLooper())
    private val playing = mutableSetOf<MediaPlayer>()
    private var silence: AudioTrack? = null
    private var awake: PowerManager.WakeLock? = null
    private var kept: Sitting? = null
    /** Whether somebody had the app before them when it began. Only then does Android 17 let it be heard as music is. */
    private var isByHand = false

    override fun onBind(intent: Intent): IBinder? = null

    override fun onStartCommand(intent: Intent, flags: Int, startId: Int): Int {
        val sitting = Sitting(intent)
        val now = System.currentTimeMillis()
        ServiceCompat.startForeground(this, INCENSE, incense(sitting), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        if (sitting.out + FADES_MS < now) {
            stop()
            return START_NOT_STICKY
        }
        if (!intent.getBooleanExtra(WOKEN, false) && flags and START_FLAG_REDELIVERY == 0) isByHand = true
        wakeFor(sitting, intent)
        if (kept?.lit == sitting.lit && kept?.long == sitting.long) return START_REDELIVER_INTENT
        kept = sitting
        clock.removeCallbacksAndMessages(null)
        awake?.release()
        awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "altar:sitting").apply { acquire(sitting.out + 2 * FADES_MS - now) }
        sitting.moments.zip(sitting.rings).filter { (at) -> sitting.lit + at >= now }.forEach { (at, ring) ->
            clock.postDelayed({
                ring(ring)
                wakeFor(sitting, intent)
            }, sitting.lit + at - now)
        }
        silence?.release()
        silence = playSilence()
        burnDown(sitting)
        clock.postDelayed({ isOut() }, sitting.out - now)
        return START_REDELIVER_INTENT
    }

    override fun onDestroy() {
        clock.removeCallbacksAndMessages(null)
        playing.forEach { it.release() }
        silence?.release()
        awake?.release()
    }

    /** Between the bells silence plays, as on an iPhone, because a phone may stop a service that only says that it plays. */
    private fun playSilence(): AudioTrack {
        /* One second of it, over and over. It isn't quite nothing, but far too high and too faint for any ear. */
        val second = ShortArray(RATE) { if (it % 2 == 0) 1 else -1 }
        return AudioTrack.Builder()
            .setAudioAttributes(sound)
            .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(second.size * Short.SIZE_BYTES)
            .build()
            .apply {
                write(second, 0, second.size)
                setLoopPoints(0, second.size, -1)
                play()
            }
    }

    /** Android 17 silences whatever wasn't begun by hand, except for alarms. */
    private val sound get() = AudioAttributes.Builder().setUsage(if (isByHand) AudioAttributes.USAGE_MEDIA else AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()

    /** Some phones stop even this: a OnePlus does in the moment somebody swipes the app away, and would begin it again only many minutes later. An alarm outlives that. So one is always set, for shortly before the next bell, or for sooner if that is long. While the sitting goes on by itself, it changes nothing but the next alarm. */
    private fun wakeFor(sitting: Sitting, intent: Intent) {
        val alarms = getSystemService(AlarmManager::class.java)
        val wakes = PendingIntent.getForegroundService(this, 0, Intent(intent).putExtra(WOKEN, true), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val now = System.currentTimeMillis()
        val bell = sitting.moments.map { sitting.lit + it - WAKES_BEFORE_MS }.filter { it > now }.minOrNull() ?: return alarms.cancel(wakes)
        val next = minOf(bell, now + LOOKS_EVERY_MS)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, wakes)
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, wakes)
    }

    /** One that rings as an alarm is no louder than the others would have been. */
    private fun ring(name: String) {
        val bell = MediaPlayer()
        playing.add(bell)
        bell.setAudioAttributes(sound)
        if (!isByHand) (loudness(AudioManager.STREAM_MUSIC) / loudness(AudioManager.STREAM_ALARM).coerceAtLeast(0.01f)).coerceAtMost(1f).let { bell.setVolume(it, it) }
        bell.setOnCompletionListener {
            playing.remove(it)
            it.release()
        }
        assets.openFd("public/voice/bell-$name.mp3").use { bell.setDataSource(it) }
        bell.prepare()
        bell.start()
    }

    private fun loudness(stream: Int): Float = getSystemService(AudioManager::class.java).run { getStreamVolume(stream).toFloat() / getStreamMaxVolume(stream) }

    /** It is drawn again as often as anyone could see that it is shorter. */
    private fun burnDown(sitting: Sitting) {
        val every = maxOf(SHORTEST_MS, sitting.long / STEPS)
        clock.postDelayed({
            if (System.currentTimeMillis() < sitting.out) {
                show(incense(sitting))
                burnDown(sitting)
            }
        }, every)
    }

    /** The ashes lie there for as long as on the altar. Until the last bell has faded the service stays, because Android 17 silences an app without one. */
    private fun isOut() {
        val ashes = about("The incense is out").setAutoCancel(true).setTimeoutAfter(ASHES_LIE_MS).setOnlyAlertOnce(true)
        val lying = (if (isLive) ashes else ashes.drawn(0f)).build()
        show(lying)
        clock.postDelayed({
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_DETACH)
            /* Only what is shown again without the service can be swiped away. */
            show(lying)
            stopSelf()
        }, FADES_MS)
    }

    private fun stop() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun show(notification: Notification) = getSystemService(NotificationManager::class.java).notify(INCENSE, notification)

    private fun about(title: String): NotificationCompat.Builder {
        /* A kind that is less important isn't seen on the lock screen. So this one is, and makes no sound. */
        val kind = NotificationChannel(KIND, "Incense while you sit", NotificationManager.IMPORTANCE_DEFAULT).apply {
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
        }
        getSystemService(NotificationManager::class.java).createNotificationChannel(kind)
        val home = PendingIntent.getActivity(this, 0, packageManager.getLaunchIntentForPackage(packageName), PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, KIND)
            .setSmallIcon(R.drawable.flame)
            .setColor(getColor(R.color.flame))
            .setContentTitle(title)
            .setContentIntent(home)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setShowWhen(false)
    }

    /** Later phones show it live, in a form of their own, and wherever somebody looks. Others show what is drawn here. */
    private val isLive get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.BAKLAVA && Build.VERSION.SDK_INT_FULL >= Build.VERSION_CODES_FULL.BAKLAVA_1 && getSystemService(NotificationManager::class.java).canPostPromotedNotifications()

    /** How much of the stick is left when each bell rings. The one that rings as it is lit isn't among them. */
    private fun hung(sitting: Sitting) = sitting.moments.map { 1 - it.toFloat() / sitting.long }.filter { it < 0.97f }

    private fun incense(sitting: Sitting): Notification {
        val left = ((sitting.out - System.currentTimeMillis()).toFloat() / sitting.long).coerceIn(0f, 1f)
        val burns = about("Incense").setOngoing(true).setOnlyAlertOnce(true).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        return (if (isLive) burns.live(left, hung(sitting)) else burns.drawn(left, hung(sitting))).build()
    }

    /** What is left of the stick is brown. The flame stands where it burns, and a point of brass where each bell hangs that is still to come. */
    private fun NotificationCompat.Builder.live(left: Float, bells: List<Float>) = setRequestPromotedOngoing(true).setStyle(
        ProgressStyle()
            .setProgressSegments(listOf(ProgressStyle.Segment(WHOLE).setColor(getColor(R.color.incense))))
            .setProgressPoints(bells.filter { it < left }.map { ProgressStyle.Point((it * WHOLE).roundToInt().coerceAtLeast(WHOLE / 100)).setColor(getColor(R.color.brass)) })
            .setProgressTrackerIcon(IconCompat.createWithResource(this@SittingService, R.drawable.flame_burning))
            .setProgress((left * WHOLE).roundToInt()),
    )

    private fun NotificationCompat.Builder.drawn(left: Float, bells: List<Float> = kept?.let(::hung).orEmpty()): NotificationCompat.Builder {
        val picture = RemoteViews(packageName, R.layout.incense).apply { setImageViewBitmap(R.id.incense, IncensePicture(this@SittingService).draw(left, bells)) }
        return setStyle(NotificationCompat.DecoratedCustomViewStyle()).setCustomContentView(picture).setCustomBigContentView(picture)
    }

    companion object {
        private const val LIT = "lit"
        private const val LONG = "long"
        private const val MOMENTS = "moments"
        private const val RINGS = "rings"
        private const val WOKEN = "woken"
        private const val KIND = "sitting"
        private const val INCENSE = 108
        private const val WHOLE = 1000
        private const val STEPS = 200
        private const val SHORTEST_MS = 5_000L
        private const val FADES_MS = 15_000L
        private const val WAKES_BEFORE_MS = 2_000L
        /** Android lets an app have 72 such alarms in an hour while the phone sleeps. */
        private const val LOOKS_EVERY_MS = 90_000L
        private const val RATE = 48_000
        private const val ASHES_LIE_MS = 30 * 60_000L

        fun begin(context: Context, lit: Long, long: Long, bells: List<Pair<Long, String>>) {
            val intent = Intent(context, SittingService::class.java)
                .putExtra(LIT, lit)
                .putExtra(LONG, long)
                .putExtra(MOMENTS, bells.map { it.first }.toLongArray())
                .putExtra(RINGS, bells.map { it.second }.toTypedArray())
            ContextCompat.startForegroundService(context, intent)
        }

        fun rise(context: Context) {
            val service = Intent(context, SittingService::class.java)
            PendingIntent.getForegroundService(context, 0, service, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)?.let { context.getSystemService(AlarmManager::class.java).cancel(it) }
            context.stopService(service)
            context.getSystemService(NotificationManager::class.java).cancel(INCENSE)
        }
    }
}
