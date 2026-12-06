package com.sinistero.sevt.voicecompanion

import android.content.Context
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.zip.GZIPInputStream

/**
 * Downloads and extracts the same Apache-2.0 Vosk model already hosted by SEVT.
 * The browser tar.gz is reused; no duplicate model is bundled in the APK.
 */
object ModelManager {
    const val MODEL_URL = "https://alzaabixiv.github.io/sevt/speech-models/vosk-model-small-en-us-0.15.tar.gz"
    const val EXPECTED_SHA = "5afb035f49f1bfb87b90aef0e0bb48be2127e897f7aad8aa3992efe8d63f7323"
    const val EXPECTED_BYTES = 41206587L
    const val MODEL_VERSION = "vosk-small-en-us-0.15-r1"

    @Volatile var state: String = "idle"
    @Volatile var progress: Int = 0
    @Volatile var error: String = ""
    @Volatile var installedBytes: Long = 0

    fun modelDir(ctx: Context): File = File(ctx.filesDir, "vosk-model")
    fun marker(ctx: Context): File = File(ctx.filesDir, "sevt-vosk-model.json")

    fun isInstalled(ctx: Context): Boolean =
        File(modelDir(ctx), "am/final.mdl").isFile && marker(ctx).isFile

    fun installedVersion(ctx: Context): String = try {
        JSONObject(marker(ctx).readText()).optString("version", "")
    } catch (e: Exception) { "" }

    fun refreshInstalledBytes(ctx: Context) {
        installedBytes = if (isInstalled(ctx)) dirSize(modelDir(ctx)) else 0
    }

    fun remove(ctx: Context) {
        modelDir(ctx).deleteRecursively()
        marker(ctx).delete()
        installedBytes = 0
        state = "idle"; progress = 0; error = ""
    }

    fun verifyInstalled(ctx: Context): Pair<Boolean, String> {
        val dir = modelDir(ctx)
        val mdl = File(dir, "am/final.mdl")
        val conf = File(dir, "conf/model.conf")
        val mk = marker(ctx)
        if (!mdl.isFile || !conf.isFile || !mk.isFile) return Pair(false, "Model files missing or incomplete")
        val ver = installedVersion(ctx)
        if (ver != MODEL_VERSION) return Pair(false, "Model version mismatch ($ver)")
        refreshInstalledBytes(ctx)
        return Pair(true, "Verified $ver (${String.format(java.util.Locale.US, "%.1f MB", installedBytes / 1048576.0)})")
    }

    fun ensure(ctx: Context, forceReinstall: Boolean = false, done: (Boolean, String) -> Unit) {
        if (!forceReinstall && isInstalled(ctx) && installedVersion(ctx) == MODEL_VERSION) {
            state = "ready"; progress = 100; error = ""
            refreshInstalledBytes(ctx)
            done(true, "")
            return
        }
        Thread {
            val tmpArchive = File(ctx.cacheDir, "sevt-vosk-model.tar.gz")
            val tmpDir = File(ctx.cacheDir, "sevt-vosk-extract")
            try {
                if (ctx.filesDir.usableSpace < 120L * 1024L * 1024L) {
                    throw IOException("Not enough free storage (need at least 120 MB)")
                }
                state = "downloading"; progress = 0; error = ""
                tmpDir.deleteRecursively()
                tmpArchive.delete()
                download(tmpArchive)
                if (tmpArchive.length() != EXPECTED_BYTES) throw IOException("Model size mismatch: ${tmpArchive.length()}")
                state = "verifying"
                val sha = sha256(tmpArchive)
                if (!sha.equals(EXPECTED_SHA, true)) throw IOException("Model checksum mismatch")
                state = "extracting"; progress = 0
                tmpDir.mkdirs()
                extractTarGz(tmpArchive, tmpDir)
                val finalDir = modelDir(ctx)
                finalDir.deleteRecursively()
                if (!tmpDir.renameTo(finalDir)) {
                    tmpDir.copyRecursively(finalDir, overwrite = true)
                    tmpDir.deleteRecursively()
                }
                if (!File(finalDir, "am/final.mdl").isFile) throw IOException("Model archive did not contain the expected files")
                marker(ctx).writeText(JSONObject().put("version", MODEL_VERSION).put("sha256", EXPECTED_SHA).put("installedAt", System.currentTimeMillis()).toString())
                tmpArchive.delete()
                refreshInstalledBytes(ctx)
                state = "ready"; progress = 100
                done(true, "")
            } catch (e: Exception) {
                tmpArchive.delete()
                tmpDir.deleteRecursively()
                state = "error"; error = e.message ?: "Model installation failed"
                done(false, error)
            }
        }.start()
    }

    private fun download(dest: File) {
        val c = URL(MODEL_URL).openConnection() as HttpURLConnection
        c.connectTimeout = 20000
        c.readTimeout = 30000
        c.instanceFollowRedirects = true
        c.connect()
        if (c.responseCode !in 200..299) throw IOException("Download failed (HTTP ${c.responseCode})")
        val total = if (c.contentLengthLong > 0) c.contentLengthLong else EXPECTED_BYTES
        BufferedInputStream(c.inputStream).use { input ->
            FileOutputStream(dest).use { out ->
                val buf = ByteArray(64 * 1024); var read: Int; var sum = 0L; var last = -1
                while (input.read(buf).also { read = it } > 0) {
                    out.write(buf, 0, read); sum += read
                    val p = ((sum * 100) / total).toInt().coerceIn(0, 100)
                    if (p != last) { progress = p; last = p }
                }
            }
        }
        c.disconnect()
    }

    private fun sha256(file: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buf = ByteArray(64 * 1024); var read: Int
            while (input.read(buf).also { read = it } > 0) md.update(buf, 0, read)
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    private fun dirSize(dir: File): Long = dir.walkTopDown().filter { it.isFile }.sumOf { it.length() }

    /** Minimal ustar extractor; strips leading "./" and refuses paths outside the target. */
    private fun extractTarGz(archive: File, dest: File) {
        val root = dest.canonicalFile
        GZIPInputStream(archive.inputStream().buffered()).use { gz ->
            val header = ByteArray(512)
            while (true) {
                var read = 0
                while (read < 512) {
                    val n = gz.read(header, read, 512 - read)
                    if (n < 0) return
                    read += n
                }
                if (header.all { it.toInt() == 0 }) return
                var name = String(header, 0, 100, Charsets.UTF_8).trimEnd('\u0000')
                val prefix = String(header, 345, 155, Charsets.UTF_8).trimEnd('\u0000')
                if (prefix.isNotEmpty()) name = "$prefix/$name"
                val sizeField = String(header, 124, 12, Charsets.US_ASCII).trim('\u0000', ' ')
                val size = try { sizeField.toLong(8) } catch (e: Exception) { 0L }
                val type = header[156].toInt().toChar()
                name = name.removePrefix("./").trimStart('/')
                if (name.isEmpty()) { skip(gz, size); continue }
                if (name.contains("..")) throw IOException("Unsafe model path")
                val out = File(root, name)
                if (!out.canonicalPath.startsWith(root.canonicalPath + File.separator) && out.canonicalPath != root.canonicalPath)
                    throw IOException("Unsafe model path")
                if (type == '5' || name.endsWith("/")) {
                    out.mkdirs()
                } else if (type == '0' || type == '\u0000') {
                    out.parentFile?.mkdirs()
                    FileOutputStream(out).use { fos ->
                        var left = size
                        val buf = ByteArray(64 * 1024)
                        while (left > 0) {
                            val n = gz.read(buf, 0, minOf(buf.size.toLong(), left).toInt())
                            if (n < 0) break
                            fos.write(buf, 0, n); left -= n
                        }
                    }
                } else {
                    skip(gz, size)
                }
                val pad = (512 - (size % 512)) % 512
                if (pad > 0) skip(gz, pad)
            }
        }
    }

    private fun skip(input: java.io.InputStream, count: Long) {
        var left = count
        val buf = ByteArray(8192)
        while (left > 0) {
            val n = input.read(buf, 0, minOf(buf.size.toLong(), left).toInt())
            if (n < 0) break
            left -= n
        }
    }
}
