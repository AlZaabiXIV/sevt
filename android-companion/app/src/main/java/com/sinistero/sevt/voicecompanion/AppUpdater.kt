package com.sinistero.sevt.voicecompanion

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Integrated Application Update System 2.0 (IAUS 2.0)
 *
 * - detects updates independently of the SEVT account,
 * - reads the actual installed version from PackageManager,
 * - stores and reuses a verified APK instead of downloading it again,
 * - persists the lifecycle so a process kill or a cancelled installer can be
 *   reconciled on the next launch,
 * - reports genuine PackageInstaller results.
 */
object AppUpdater {
    const val MANIFEST_URL = "https://alzaabixiv.github.io/sevt/downloads/android-release.json"
    const val STATE_IDLE = "idle"
    const val STATE_AVAILABLE = "available"
    const val STATE_DOWNLOADED = "downloaded"
    const val STATE_AWAITING_CONFIRMATION = "awaiting_confirmation"
    const val STATE_SUCCESS = "success"
    const val STATE_CANCELLED = "cancelled"
    const val STATE_FAILED = "failed"

    data class ReleaseInfo(
        val versionCode: Int,
        val versionName: String,
        val apkUrl: String,
        val apkSize: Long,
        val sha256: String,
        val releaseNotes: String,
        val minSdk: Int = 26
    )

    data class InstalledInfo(val versionName: String, val versionCode: Int, val signingSha256: String)

    data class PendingInstall(val versionCode: Int, val versionName: String, val path: String, val at: Long)

    data class ReconcileResult(val kind: String, val versionName: String, val versionCode: Int, val apkPath: String?)

    interface CheckCallback {
        fun onUpdateAvailable(info: ReleaseInfo)
        fun onUpToDate(installedVersion: String)
        fun onError(error: String)
    }

    interface DownloadCallback {
        fun onProgress(bytesDownloaded: Long, totalBytes: Long, percent: Int)
        fun onVerifying()
        fun onReusingCached()
        fun onReadyToInstall(apkFile: File)
        fun onError(error: String)
    }

    // ---------------- installed version ----------------

    fun installedInfo(ctx: Context): InstalledInfo {
        val pm = ctx.packageManager
        val pi = pm.getPackageInfo(
            ctx.packageName,
            if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES
            else @Suppress("DEPRECATION") PackageManager.GET_SIGNATURES
        )
        val code = if (Build.VERSION.SDK_INT >= 28) pi.longVersionCode.toInt() else @Suppress("DEPRECATION") pi.versionCode
        val name = pi.versionName ?: Config.APP_VERSION
        return InstalledInfo(name, code, signingSha256(pm, pi))
    }

    private fun signingSha256(pm: PackageManager, pi: android.content.pm.PackageInfo): String {
        val sigs = if (Build.VERSION.SDK_INT >= 28) {
            pi.signingInfo?.apkContentsSigners
        } else {
            @Suppress("DEPRECATION") pi.signatures
        } ?: return ""
        if (sigs.isEmpty()) return ""
        val digest = MessageDigest.getInstance("SHA-256")
        digest.update(sigs[0].toByteArray())
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun archiveInfo(ctx: Context, file: File): android.content.pm.PackageInfo? {
        return try {
            ctx.packageManager.getPackageArchiveInfo(
                file.absolutePath,
                if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES
                else @Suppress("DEPRECATION") PackageManager.GET_SIGNATURES
            )
        } catch (e: Exception) { null }
    }

    // ---------------- update check ----------------

    fun reminderAllows(ctx: Context): Boolean {
        return System.currentTimeMillis() >= CompanionPrefs.updateReminderAt(ctx)
    }

    fun setReminderLater(ctx: Context, hours: Long = 6) {
        CompanionPrefs.setUpdateReminderAt(ctx, System.currentTimeMillis() + hours * 3600_000L)
    }

    fun checkForUpdate(ctx: Context, callback: CheckCallback) {
        Thread {
            var conn: HttpURLConnection? = null
            try {
                DiagLog.add("UPDATE", "Update check started")
                conn = (URL(MANIFEST_URL).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 10000
                    readTimeout = 10000
                    useCaches = false
                    setRequestProperty("Cache-Control", "no-cache")
                }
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

                val installed = installedInfo(ctx)
                DiagLog.add("UPDATE", "Manifest received: latest v$latestName ($latestCode), installed v${installed.versionName} (${installed.versionCode})")
                CompanionPrefs.setUpdateLastCheckAt(ctx, System.currentTimeMillis())

                if (latestCode > installed.versionCode && apkUrl.isNotBlank()) {
                    val info = ReleaseInfo(latestCode, latestName, apkUrl, apkSize, sha256, notes)
                    CompanionPrefs.setUpdateState(ctx, STATE_AVAILABLE)
                    DiagLog.add("UPDATE", "Update available: v$latestName (build $latestCode)")
                    callback.onUpdateAvailable(info)
                } else {
                    CompanionPrefs.setUpdateState(ctx, STATE_IDLE)
                    DiagLog.add("UPDATE", "App is up to date: v${installed.versionName} (${installed.versionCode})")
                    callback.onUpToDate(installed.versionName)
                }
            } catch (e: Exception) {
                DiagLog.add("UPDATE", "Update check failed: ${e.message}", "WARN")
                callback.onError(e.message ?: "Update check unavailable")
            } finally {
                conn?.disconnect()
            }
        }.apply { name = "sevt-update-check"; start() }
    }

    // ---------------- local package cache ----------------

    fun updatesDir(ctx: Context): File = File(ctx.filesDir, "updates").apply { mkdirs() }

    private fun expectedFile(ctx: Context, info: ReleaseInfo): File {
        val tag = if (info.sha256.length >= 12) info.sha256.take(12) else "nosha"
        return File(updatesDir(ctx), "sevt-companion-${info.versionCode}-$tag.apk")
    }

    fun sha256Of(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        FileInputStream(file).use { fis ->
            val b = ByteArray(32768)
            var n: Int
            while (fis.read(b).also { n = it } != -1) digest.update(b, 0, n)
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    /**
     * Returns a verified APK for this release, or null. Never trusts a file
     * merely because it exists.
     */
    fun verifiedCachedApk(ctx: Context, info: ReleaseInfo): File? {
        val f = expectedFile(ctx, info)
        if (!f.exists() || f.length() <= 0L) return null
        if (info.apkSize > 0 && f.length() != info.apkSize) {
            DiagLog.add("UPDATE", "Cached package rejected: size mismatch", "WARN"); return null
        }
        if (info.sha256.isNotBlank() && !sha256Of(f).equals(info.sha256, true)) {
            DiagLog.add("UPDATE", "Cached package rejected: SHA-256 mismatch", "WARN"); return null
        }
        val arch = archiveInfo(ctx, f)
        if (arch == null || arch.packageName != ctx.packageName) {
            DiagLog.add("UPDATE", "Cached package rejected: package identity mismatch", "WARN"); return null
        }
        val code = if (Build.VERSION.SDK_INT >= 28) arch.longVersionCode.toInt() else @Suppress("DEPRECATION") arch.versionCode
        if (code != info.versionCode) {
            DiagLog.add("UPDATE", "Cached package rejected: versionCode $code != ${info.versionCode}", "WARN"); return null
        }
        val installed = installedInfo(ctx)
        if (installed.signingSha256.isNotBlank() && signingSha256(ctx.packageManager, arch) != installed.signingSha256) {
            DiagLog.add("UPDATE", "Cached package rejected: signing certificate mismatch", "WARN"); return null
        }
        DiagLog.add("UPDATE", "Verified cached update located: ${f.name}")
        return f
    }

    fun cleanupObsolete(ctx: Context, keepCode: Int) {
        val dir = updatesDir(ctx)
        dir.listFiles()?.forEach { f ->
            val keep = f.name.contains("-${keepCode}-")
            if (!keep && (f.name.endsWith(".apk") || f.name.endsWith(".part"))) {
                try { f.delete() } catch (e: Exception) {}
            }
        }
    }

    fun clearDownloaded(ctx: Context) {
        val dir = updatesDir(ctx)
        dir.listFiles()?.forEach { try { it.delete() } catch (e: Exception) {} }
        CompanionPrefs.setUpdateState(ctx, STATE_IDLE)
    }

    // ---------------- download ----------------

    fun downloadAndVerify(ctx: Context, info: ReleaseInfo, callback: DownloadCallback) {
        val cached = verifiedCachedApk(ctx, info)
        if (cached != null) {
            callback.onReusingCached()
            callback.onReadyToInstall(cached)
            return
        }
        Thread {
            var conn: HttpURLConnection? = null
            val finalFile = expectedFile(ctx, info)
            val partFile = File(finalFile.parentFile, finalFile.name + ".part")
            try {
                DiagLog.add("UPDATE", "Download started: ${info.apkUrl}")
                CompanionPrefs.setUpdateState(ctx, "downloading")
                // A part at or beyond the expected size can never be resumed: the
                // server answers 416 and the old code kept the file, so every retry
                // failed identically. Reset it before the first request.
                if (partFile.exists() && info.apkSize > 0 && partFile.length() >= info.apkSize) {
                    DiagLog.add("UPDATE", "Discarding an over-length partial download (" + partFile.length() + " bytes)", "WARN")
                    partFile.delete()
                }
                var startBytes = if (partFile.exists()) partFile.length() else 0L
                var url = URL(info.apkUrl)
                var redirects = 0
                var response = 0
                while (redirects < 5) {
                    conn = (url.openConnection() as HttpURLConnection).apply {
                        connectTimeout = 15000
                        readTimeout = 30000
                        instanceFollowRedirects = true
                        if (startBytes > 0) setRequestProperty("Range", "bytes=$startBytes-")
                    }
                    response = conn.responseCode
                    if (response == 301 || response == 302 || response == 307 || response == 308) {
                        val loc = conn.getHeaderField("Location")
                        conn.disconnect()
                        if (loc.isNullOrBlank()) break
                        url = URL(url, loc); redirects++; continue
                    }
                    break
                }
                if (response == 416) {
                    // The requested range is unsatisfiable. Either the file is
                    // already complete, or the partial state is unusable.
                    if (info.apkSize > 0 && partFile.exists() && partFile.length() == info.apkSize) {
                        callback.onVerifying()
                        val ok = info.sha256.isBlank() || sha256Of(partFile).equals(info.sha256.trim(), ignoreCase = true)
                        if (ok) {
                            if (finalFile.exists()) finalFile.delete()
                            if (!partFile.renameTo(finalFile)) throw IllegalStateException("Could not finalize the cached package")
                            CompanionPrefs.setUpdateState(ctx, "ready")
                            DiagLog.add("UPDATE", "HTTP 416 resolved: the cached file is already complete and verified")
                            callback.onReadyToInstall(finalFile)
                            return@Thread
                        }
                        partFile.delete()
                    } else if (partFile.exists()) {
                        partFile.delete()
                    }
                    DiagLog.add("UPDATE", "HTTP 416: partial state reset, restarting a clean download", "WARN")
                    throw IllegalStateException("The previous download could not be resumed. It has been cleared — press Update Now to download again.")
                }
                if (response !in 200..299) throw IllegalStateException("Download HTTP $response")
                val active = conn ?: throw IllegalStateException("Download connection unavailable")

                if (response != 206) {
                    // A resume that returns the whole representation must never be
                    // appended to the partial file.
                    startBytes = 0L
                    if (partFile.exists()) partFile.delete()
                } else {
                    val cr = active.getHeaderField("Content-Range") ?: ""
                    val from = cr.substringAfter("bytes ", "").substringBefore("-").trim().toLongOrNull()
                    if (from == null || from != startBytes) {
                        DiagLog.add("UPDATE", "Unexpected Content-Range '$cr' for offset $startBytes; restarting cleanly", "WARN")
                        startBytes = 0L
                        if (partFile.exists()) partFile.delete()
                        throw IllegalStateException("The download could not be resumed cleanly. It has been reset — press Update Now.")
                    }
                }
                val totalLength = if (response == 206) startBytes + active.contentLengthLong
                                  else if (active.contentLengthLong > 0) active.contentLengthLong else info.apkSize
                val output = FileOutputStream(partFile, startBytes > 0)
                val input = active.inputStream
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
                        callback.onProgress(totalRead, totalLength, percent)
                    }
                }
                output.flush(); output.close(); input.close()

                if (info.apkSize > 0 && partFile.length() != info.apkSize) {
                    throw IllegalStateException("Downloaded size ${partFile.length()} does not match ${info.apkSize}")
                }
                callback.onVerifying()
                DiagLog.add("UPDATE", "Download completed (${partFile.length()} bytes); verifying")
                if (info.sha256.isNotBlank()) {
                    val calculated = sha256Of(partFile)
                    if (!calculated.equals(info.sha256.trim(), ignoreCase = true)) {
                        partFile.delete()
                        throw IllegalStateException("SHA-256 checksum mismatch")
                    }
                }
                if (finalFile.exists()) finalFile.delete()
                if (!partFile.renameTo(finalFile)) throw IllegalStateException("Could not finalize the downloaded package")
                val verified = verifiedCachedApk(ctx, info)
                if (verified == null) {
                    finalFile.delete()
                    throw IllegalStateException("Downloaded package failed identity or signature verification")
                }
                CompanionPrefs.setUpdateState(ctx, STATE_DOWNLOADED)
                callback.onReadyToInstall(verified)
            } catch (e: Exception) {
                DiagLog.add("UPDATE", "Update download failed: ${e.message}", "ERROR")
                callback.onError(e.message ?: "Update download failed")
            } finally {
                conn?.disconnect()
            }
        }.apply { name = "sevt-update-download"; start() }
    }

    // ---------------- installation ----------------

    fun installUpdate(ctx: Context, apkFile: File): Result<Unit> {
        return try {
            val arch = archiveInfo(ctx, apkFile) ?: throw IllegalStateException("Unreadable update package")
            val code = if (Build.VERSION.SDK_INT >= 28) arch.longVersionCode.toInt() else @Suppress("DEPRECATION") arch.versionCode
            val name = arch.versionName ?: ""
            val pi = ctx.packageManager.packageInstaller
            // Abandon our own stale sessions so only one can be committed.
            try {
                pi.mySessions.forEach { s ->
                    try { pi.abandonSession(s.sessionId) } catch (e: Exception) {}
                }
            } catch (e: Exception) {}

            val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
            // Restored with evidence: Stage 02.2 requested an unattended
            // self-update here. The v1.3.5 updater rewrite dropped this flag,
            // which is why Android began asking "Update this app?" again.
            // Android still enforces its own policy: if the device, the OEM or
            // the unknown-sources setting forbids a silent replacement, the
            // session reports STATUS_PENDING_USER_ACTION and the owner sees the
            // legitimate system confirmation.
            if (Build.VERSION.SDK_INT >= 31) {
                try { params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED) } catch (e: Exception) {
                    DiagLog.add("UPDATE", "Unattended install flag refused: ${e.message}", "WARN")
                }
            }
            try { params.setAppPackageName(ctx.packageName) } catch (e: Exception) {}
            val sessionId = pi.createSession(params)
            val session = pi.openSession(sessionId)
            val out = session.openWrite("sevt_update", 0, apkFile.length())
            FileInputStream(apkFile).use { it.copyTo(out) }
            session.fsync(out)
            out.close()

            CompanionPrefs.setPendingInstall(ctx, PendingInstall(code, name, apkFile.absolutePath, System.currentTimeMillis()))
            CompanionPrefs.setUpdateState(ctx, STATE_AWAITING_CONFIRMATION)

            val intent = Intent(ctx, UpdateReceiver::class.java).apply {
                action = "com.sinistero.sevt.voicecompanion.UPDATE_STATUS"
            }
            val pendingIntent = PendingIntent.getBroadcast(
                ctx, sessionId, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
            )
            session.commit(pendingIntent.intentSender)
            session.close()
            DiagLog.add("UPDATE", "Installation session $sessionId committed; awaiting Android confirmation")
            Result.success(Unit)
        } catch (e: Exception) {
            DiagLog.add("UPDATE", "PackageInstaller error: ${e.message}", "ERROR")
            Result.failure(e)
        }
    }

    // ---------------- lifecycle reconciliation ----------------

    /**
     * Called on every launch. Compares the actual installed package with any
     * persisted pending installation and returns what the UI should show.
     */
    fun reconcileOnLaunch(ctx: Context): ReconcileResult? {
        val installed = installedInfo(ctx)
        val pending = CompanionPrefs.pendingInstall(ctx)
        if (pending != null) {
            if (installed.versionCode >= pending.versionCode) {
                CompanionPrefs.clearPendingInstall(ctx)
                CompanionPrefs.setUpdateState(ctx, STATE_SUCCESS)
                CompanionPrefs.setLastInstalledVersion(ctx, installed.versionName, installed.versionCode)
                DiagLog.add("UPDATE", "Installation confirmed: running v${installed.versionName} (${installed.versionCode})")
                return ReconcileResult("success", installed.versionName, installed.versionCode, null)
            }
            val apkExists = File(pending.path).exists()
            DiagLog.add("UPDATE", "Pending installation not applied; installed ${installed.versionCode}, expected ${pending.versionCode}")
            return ReconcileResult("pending", pending.versionName, pending.versionCode, if (apkExists) pending.path else null)
        }
        val last = CompanionPrefs.updateState(ctx)
        if (last == STATE_SUCCESS && !CompanionPrefs.updateSuccessShown(ctx)) {
            CompanionPrefs.setUpdateSuccessShown(ctx, true)
            return ReconcileResult("success", installed.versionName, installed.versionCode, null)
        }
        return null
    }
}
