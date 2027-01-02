package app.yogananda.altar

import android.content.Context
import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException

/** What somebody would miss if this phone were lost, as the site wrote it down. It is all that goes along with the phone's own backup, as `xml/goes_along.xml` says. */
object Spare {
    private fun file(context: Context) = AtomicFile(File(context.filesDir, "spare.json"))

    fun kept(context: Context): String? = try {
        file(context).readFully().decodeToString()
    } catch (_: FileNotFoundException) {
        null
    }

    /** Whole, or as it was before. */
    fun keep(context: Context, spare: String) {
        val file = file(context)
        val writes = file.startWrite()
        try {
            writes.write(spare.encodeToByteArray())
            file.finishWrite(writes)
        } catch (why: IOException) {
            file.failWrite(writes)
            throw why
        }
    }
}
