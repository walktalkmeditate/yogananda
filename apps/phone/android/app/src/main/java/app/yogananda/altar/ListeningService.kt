package app.yogananda.altar

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.BitmapFactory
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/** What the page plays, and how far along that is, in milliseconds. */
data class Heard(val title: String, val from: String, val isHeard: Boolean, val at: Long, val long: Long, val speed: Float)

/**
 * The page plays the book by itself. This keeps it alive behind a dark screen, where Android silences and then stops an app
 * without such a service. It also shows what is heard on the lock screen and in a car, and hands on what somebody does there.
 */
class ListeningService : Service() {
    private val clock = Handler(Looper.getMainLooper())
    private lateinit var session: MediaSession
    private lateinit var awake: PowerManager.WakeLock

    /** The headphones were taken off. Nobody around wants to hear it. */
    private val unplugged = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = tellThePage("pause")
    }

    override fun onBind(intent: Intent): IBinder? = null

    override fun onCreate() {
        session = MediaSession(this, "altar:listening").apply {
            setCallback(object : MediaSession.Callback() {
                override fun onPlay() = tellThePage("play")
                override fun onPause() = tellThePage("pause")
                override fun onStop() = tellThePage("pause")
                override fun onSkipToPrevious() = tellThePage("previoustrack")
                override fun onSkipToNext() = tellThePage("nexttrack")
                override fun onSeekTo(pos: Long) = tellThePage("seekto", pos / 1000.0)
            })
            isActive = true
        }
        awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "altar:listening").apply { setReferenceCounted(false) }
        ContextCompat.registerReceiver(this, unplugged, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED)
        running = this
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val heard = heard
        /* It was asked for, so it has to show itself once, even if nobody wants it anymore by now. */
        show(heard ?: NOTHING)
        if (heard == null) stop()
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = null
        clock.removeCallbacksAndMessages(null)
        unregisterReceiver(unplugged)
        awake.release()
        session.release()
    }

    /** Without the app, nobody plays anything. */
    override fun onTaskRemoved(rootIntent: Intent?) = stop()

    private fun show(heard: Heard) {
        session.setMetadata(
            MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, heard.title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, heard.from)
                .putLong(MediaMetadata.METADATA_KEY_DURATION, heard.long)
                .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, flame)
                .build(),
        )
        session.setPlaybackState(
            PlaybackState.Builder()
                .setActions(CAN_BE_DONE)
                .setState(if (heard.isHeard) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED, heard.at, if (heard.isHeard) heard.speed else 0f)
                .build(),
        )
        ServiceCompat.startForeground(this, LISTENING, notice(heard), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        clock.removeCallbacksAndMessages(null)
        if (heard.isHeard) {
            awake.acquire(LONGEST_MS)
        } else {
            awake.release()
            clock.postDelayed(::stop, RESTS_MS)
        }
    }

    private fun stop() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private val flame by lazy { assets.open("public/icon/512.png").use(BitmapFactory::decodeStream) }

    private fun notice(heard: Heard): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(KIND, "What is being read", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
        val home = PendingIntent.getActivity(this, 0, packageManager.getLaunchIntentForPackage(packageName), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, KIND)
            .setSmallIcon(R.drawable.flame)
            .setContentTitle(heard.title)
            .setContentText(heard.from)
            .setContentIntent(home)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setShowWhen(false)
            .setOngoing(heard.isHeard)
            .setStyle(Notification.MediaStyle().setMediaSession(session.sessionToken))
            .build()
    }

    companion object {
        private const val KIND = "listening"
        private const val LISTENING = 48
        /** Somebody who let it rest may go on from the lock screen for this long. */
        private const val RESTS_MS = 10 * 60_000L
        private const val LONGEST_MS = 4 * 60 * 60_000L
        private const val CAN_BE_DONE =
            PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_STOP or
                PlaybackState.ACTION_SKIP_TO_PREVIOUS or PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SEEK_TO
        private val NOTHING = Heard("", "", false, 0, 0, 1f)

        private var running: ListeningService? = null
        private var heard: Heard? = null

        /** Does on the page what somebody has done elsewhere, and says to which second, if that matters. */
        var tellThePage: (deed: String, to: Double?) -> Unit = { _, _ -> }
        private fun tellThePage(deed: String) = tellThePage(deed, null)

        fun show(context: Context, now: Heard) {
            heard = now
            running?.show(now) ?: if (now.isHeard) ContextCompat.startForegroundService(context, Intent(context, ListeningService::class.java)) else return
        }

        fun end() {
            heard = null
            running?.stop()
        }
    }
}
