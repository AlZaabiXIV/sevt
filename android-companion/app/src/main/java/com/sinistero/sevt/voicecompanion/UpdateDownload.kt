package com.sinistero.sevt.voicecompanion

import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

internal object UpdateDownload {
    fun fetch(
        apkUrl: String,
        partFile: File,
        expectedSize: Long,
        onProgress: (Long, Long, Int) -> Unit,
        onRestart: (Int) -> Unit
    ) {
        var conn: HttpURLConnection? = null
        try {
            var startBytes = partFile.length()
            var url = URL(apkUrl)
            var redirects = 0
            var response: Int
            var active: HttpURLConnection
            while (true) {
                active = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15000
                    readTimeout = 30000
                    instanceFollowRedirects = false
                    setRequestProperty("Accept-Encoding", "identity")
                    if (startBytes > 0) setRequestProperty("Range", "bytes=$startBytes-")
                }
                conn = active
                response = active.responseCode
                if (response in listOf(301, 302, 303, 307, 308)) {
                    val location = active.getHeaderField("Location")
                    if (++redirects > 5 || location.isNullOrBlank()) {
                        throw IllegalStateException("Could not resolve the update download URL")
                    }
                    val destination = URL(url, location)
                    if (url.protocol == "https" && destination.protocol != "https") {
                        throw IllegalStateException("The update download redirect was not secure")
                    }
                    active.disconnect()
                    url = destination
                    continue
                }
                val badRange = response == 206 && !validResumeRange(
                    active.getHeaderField("Content-Range"), startBytes, active.contentLengthLong, expectedSize
                )
                if (response == 200) {
                    startBytes = 0L
                    break
                }
                if (response == 206 && !badRange) break
                if (startBytes == 0L || (response != 416 && !badRange)) {
                    throw IllegalStateException("Download HTTP $response")
                }

                // An unusable resume gets one clean, full request in the
                // same operation. A full request cannot enter this retry.
                onRestart(response)
                active.disconnect()
                if (!partFile.delete()) throw IllegalStateException("Could not clear the partial download")
                startBytes = 0L
                url = URL(apkUrl)
                redirects = 0
            }
            val totalLength = if (response == 206) startBytes + active.contentLengthLong
                              else if (active.contentLengthLong > 0) active.contentLengthLong else expectedSize
            active.inputStream.use { input ->
                FileOutputStream(partFile, startBytes > 0).use { output ->
                    val buffer = ByteArray(32768)
                    var totalRead = startBytes
                    var lastPercent = -1
                    while (true) {
                        val n = input.read(buffer)
                        if (n == -1) break
                        output.write(buffer, 0, n)
                        totalRead += n
                        val percent = if (totalLength > 0) ((totalRead * 100) / totalLength).toInt().coerceIn(0, 100) else -1
                        if (percent != lastPercent) {
                            lastPercent = percent
                            onProgress(totalRead, totalLength, percent)
                        }
                    }
                }
            }
        } finally {
            conn?.disconnect()
        }
    }

    private fun validResumeRange(header: String?, offset: Long, length: Long, expectedSize: Long): Boolean {
        if (offset <= 0 || header == null) return false
        val match = Regex("""bytes (\d+)-(\d+)/(\d+)""").matchEntire(header) ?: return false
        val from = match.groupValues[1].toLongOrNull() ?: return false
        val end = match.groupValues[2].toLongOrNull() ?: return false
        val total = match.groupValues[3].toLongOrNull() ?: return false
        return from == offset && end >= from && end == total - 1 &&
            (length < 0 || length == end - from + 1) && (expectedSize <= 0 || expectedSize == total)
    }
}
