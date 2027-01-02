package app.yogananda.altar

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import java.io.File

/** A chapter that the phone keeps or is fetching: how much of it has come, 0 to 1. */
class Recording(val address: String, val made: String, val share: Double, val file: File)

/** The chapters that somebody wants to hear with no signal. Android fetches them by itself, even if the app is closed meanwhile. */
class Recordings(private val context: Context) {
    private val fetches = context.getSystemService(DownloadManager::class.java)
    private val folder = File(context.getExternalFilesDir(null), FOLDER)

    private class Coming(val name: String, val share: Double)

    /** One that is on its way goes on. */
    fun fetch(address: String, made: String, from: String) {
        val chapter = ADDRESS.matchEntire(address)?.groupValues?.get(1) ?: throw IllegalArgumentException(address)
        require(MADE.matches(made)) { made }
        val coming = comingNow().map { it.name }
        for (kind in KINDS) {
            val name = "chapter-$chapter.$made.$kind"
            if (name in coming || File(folder, name).exists()) continue
            /* Android says only later where a file will be, but always where it is from. So its name can be read there. */
            val request = DownloadManager.Request(Uri.parse("$from/$FOLDER/chapter-$chapter.$kind?$MADE_AS=$made"))
                .setTitle("Chapter $chapter")
                .setDestinationInExternalFilesDir(context, null, "$FOLDER/$name$PART")
            fetches.enqueue(request)
        }
    }

    fun all(): List<Recording> {
        val coming = comingNow().associateBy { it.name }
        val whole = folder.list().orEmpty().filter { !it.endsWith(PART) }.toSet()
        return (coming.keys + whole).mapNotNull { NAME.matchEntire(it)?.destructured }.map { (chapter, made) -> chapter to made }.distinct().mapNotNull { (chapter, made) ->
            val (sound, levels) = KINDS.map { "chapter-$chapter.$made.$it" }
            val isWhole = sound in whole && levels in whole
            /* If half of it is there and nothing more is coming, it isn't there. */
            if (!isWhole && listOf(sound, levels).any { it !in whole && it !in coming }) return@mapNotNull null
            val share = if (isWhole) 1.0 else minOf(if (sound in whole) 1.0 else coming.getValue(sound).share, NOT_QUITE)
            Recording("/voice/chapter-$chapter.mp3", made, share, File(folder, sound))
        }
    }

    fun letGo(address: String) {
        val chapter = ADDRESS.matchEntire(address)?.groupValues?.get(1) ?: return
        val isOfIt = { name: String -> NAME.matchEntire(name.removeSuffix(PART))?.groupValues?.get(1) == chapter }
        each { id, name, _, _ -> if (isOfIt(name)) fetches.remove(id) }
        folder.listFiles().orEmpty().filter { isOfIt(it.name) }.forEach { it.delete() }
    }

    /** What is still on its way. Whatever has come whole gets its own name, and what has failed is forgotten. */
    private fun comingNow(): List<Coming> = buildList {
        each { id, name, status, share ->
            when (status) {
                DownloadManager.STATUS_SUCCESSFUL -> {
                    File(folder, name + PART).renameTo(File(folder, name))
                    fetches.remove(id)
                }
                DownloadManager.STATUS_FAILED -> fetches.remove(id)
                else -> add(Coming(name, share))
            }
        }
    }

    private fun each(work: (id: Long, name: String, status: Int, share: Double) -> Unit) {
        fetches.query(DownloadManager.Query()).use { found ->
            val column = found::getColumnIndexOrThrow
            while (found.moveToNext()) {
                val address = Uri.parse(found.getString(column(DownloadManager.COLUMN_URI)))
                val (chapter, kind) = address.lastPathSegment.orEmpty().split('.').takeIf { it.size == 2 } ?: continue
                val name = "$chapter.${address.getQueryParameter(MADE_AS)}.$kind"
                val size = found.getLong(column(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                val have = found.getLong(column(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                work(found.getLong(column(DownloadManager.COLUMN_ID)), name, found.getInt(column(DownloadManager.COLUMN_STATUS)), if (size > 0) have.toDouble() / size else 0.0)
            }
        }
    }

    private companion object {
        const val FOLDER = "voice"
        const val PART = ".part"
        const val MADE_AS = "made"
        const val NOT_QUITE = 0.99
        /** What is heard, and how loud it is as it goes, which the flames follow. */
        val KINDS = listOf("mp3", "json")
        val ADDRESS = Regex("""/voice/chapter-(\d+)\.mp3""")
        val MADE = Regex("[0-9a-f]{16}")
        val NAME = Regex("""chapter-(\d+)\.([0-9a-f]{16})\.(?:mp3|json)""")
    }
}
