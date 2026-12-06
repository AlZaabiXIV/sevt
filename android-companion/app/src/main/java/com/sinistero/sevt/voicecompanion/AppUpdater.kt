package com.sinistero.sevt.voicecompanion

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Integrated Application Update System (IAUS)
 * Automates update check, internal background download with progress,
 * SHA-256 integrity verification, and in-place PackageInstaller session.
 */
object AppUpdater {
    const val MANIFEST_URL = "https://alzaabixiv.github.io/sevt/downloads/android-release.json"

    data class ReleaseInfo(
        val versionCode: Int,
        val versionName: String,
        val apkUrl: String,
        val apkSize: Long,
        val sha256: String,
        val releaseNotes: String,
        val minSdk: Int = 26
    )

    interface CheckCallback {
        fun onUpdateAvailable(info: ReleaseInfo)
        fun onUpToDate(installedVersion: String)
        fun onError(error: String)
    }

    interface DownloadCallback {
        fun onProgress(bytesDownloaded: Long, totalBytes: Long, percent: Int)
        fun onVerifying()
        fun onReadyToInstall(apkFile: File)
        fun onError(error: String)
    }

    fun checkForUpdate(ctx: Context, callback: CheckCallback) {
        Thread {
            try {
                val conn = URL(MANIFEST_URL).openConnection() as HttpURLConnection
                conn.connectTimeout = 10000
                conn.readTimeout = 10000
                conn.useCaches = false
                if (conn.responseCode != 200) {
                    callback.onError("Server returned HTTP ${conn.responseCode}")
                    return@Thread
                }
                val body = conn.inputStream.bufferedReader().readText()
                val json = JSONObject(body)
                val latestCode = json.optInt("versionCode", 1)
                val latestName = json.optString("versionName", "1.0.0")
                val apkUrl = json.optString("apkUrl", "")
                val apkSize = json.optLong("apkSize", 0L)
                val sha256 = json.optString("sha256", "")
                val notes = json.optString("releaseNotes", "")

                val currentCode = Config.APP_BUILD.toIntOrNull() ?: 1
                if (latestCode > currentCode && apkUrl.isNotBlank()) {
                    val info = ReleaseInfo(latestCode, latestName, apkUrl, apkSize, sha256, notes)
                    DiagLog.add("UPDATE", "New update detected: v$latestName (build $latestCode)")
                    callback.onUpdateAvailable(info)
                } else {
                    DiagLog.add("UPDATE", "App is up to date: v${Config.APP_VERSION}")
                    callback.onUpToDate(Config.APP_VERSION)
                }
            } catch (e: Exception) {
                DiagLog.add("UPDATE", "Update check failed: ${e.message}", "WARN")
                callback.onError(e.message ?: "Update check unavailable")
            }
        }.apply { name = "sevt-update-check"; start() }
    }

    fun downloadAndVerify(
        ctx: Context,
        info: ReleaseInfo,
        callback: DownloadCallback
    ) {
        Thread {
            var conn: HttpURLConnection? = null
            var apkFile: File? = null
            try {
                DiagLog.add("UPDATE", "Downloading update APK from ${info.apkUrl}")
                val url = URL(info.apkUrl)
                conn = url.openConnection() as HttpURLConnection
                conn.connectTimeout = 15000
                conn.readTimeout = 30000
                conn.instanceFollowRedirects = true
                val responseCode = conn.responseCode
                if (responseCode !in 200..299) {
                    throw IllegalStateException("Download HTTP $responseCode")
                }

                val totalLength = if (conn.contentLengthLong > 0) conn.contentLengthLong else info.apkSize
                val updatesDir = File(ctx.cacheDir, "updates").apply { mkdirs() }
                apkFile = File(updatesDir, "sevt-companion-v${info.versionName}.apk")
                if (apkFile.exists()) apkFile.delete()

                val input = conn.inputStream
                val output = FileOutputStream(apkFile)
                val buffer = ByteArray(32768)
                var bytesRead: Int
                var totalRead = 0L
                var lastPercent = -1

                while (input.read(buffer).also { bytesRead = it } != -1) {
                    output.write(buffer, 0, bytesRead)
                    totalRead += bytesRead
                    val percent = if (totalLength > 0) ((totalRead * 100) / totalLength).toInt().coerceIn(0, 100) else -1
                    if (percent != lastPercent) {
                        lastPercent = percent
                        callback.onProgress(totalRead, totalLength, percent)
                    }
                }
                output.flush()
                output.close()
                input.close()

                callback.onVerifying()
                DiagLog.add("UPDATE", "Download complete ($totalRead bytes); verifying integrity")

                if (info.sha256.isNotBlank()) {
                    val digest = MessageDigest.getInstance("SHA-256")
                    FileInputStream(apkFile).use { fis ->
                        val b = ByteArray(16384)
                        var n: Int
                        while (fis.read(b).also { n = it } != -1) {
                            digest.update(b, 0, n)
                        }
                    }
                    val calculatedSha256 = digest.digest().joinToString("") { "%02x".format(it) }
                    if (!calculatedSha256.equals(info.sha256.trim(), ignoreCase = true)) {
                        apkFile.delete()
                        throw IllegalStateException("SHA-256 checksum mismatch (expected ${info.sha256.take(8)}..., got ${calculatedSha256.take(8)}...)")
                    }
                    DiagLog.add("UPDATE", "SHA-256 verified successfully: $calculatedSha256")
                }

                callback.onReadyToInstall(apkFile)
            } catch (e: Exception) {
                apkFile?.delete()
                DiagLog.add("UPDATE", "Update download failed: ${e.message}", "ERROR")
                callback.onError(e.message ?: "Update download failed")
            } finally {
                conn?.disconnect()
            }
        }.apply { name = "sevt-update-download"; start() }
    }

    fun installUpdate(ctx: Context, apkFile: File): Result<Unit> {
        return try {
            DiagLog.add("UPDATE", "Initiating PackageInstaller session for ${apkFile.name}")
            val packageInstaller = ctx.packageManager.packageInstaller
            val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
            if (Build.VERSION.SDK_INT >= 31) {
                params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
            }

            val sessionId = packageInstaller.createSession(params)
            val session = packageInstaller.openSession(sessionId)

            val outStream = session.openWrite("sevt_update", 0, apkFile.length())
            FileInputStream(apkFile).use { it.copyTo(outStream) }
            session.fsync(outStream)
            outStream.close()

            val intent = Intent(ctx, UpdateReceiver::class.java).apply {
                action = "com.sinistero.sevt.voicecompanion.UPDATE_STATUS"
            }
            val pendingIntent = PendingIntent.getBroadcast(
                ctx,
                sessionId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
            )

            session.commit(pendingIntent.intentSender)
            session.close()
            DiagLog.add("UPDATE", "PackageInstaller session committed (session $sessionId)")
            Result.success(Unit)
        } catch (e: Exception) {
            DiagLog.add("UPDATE", "PackageInstaller error: ${e.message}", "ERROR")
            Result.failure(e)
        }
    }
}
