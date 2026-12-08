package com.sinistero.sevt.voicecompanion

import android.content.Context
import org.json.JSONArray

/**
 * Unified Device Connection System (UDCS).
 *
 * The legacy Mobile Voice Bridge pairing code and the newer ITDM target
 * authorization are separate security layers. Historically the microphone
 * required the legacy code even when a valid ITDM target was selected, which
 * produced the "Pair your device first" deadlock.
 *
 * UDCS derives the real state from the authoritative stores so recognition can
 * start with a valid account while remote execution still requires an
 * authorized, online target.
 */
object Udcs {

    data class TargetInfo(
        val id: String,
        val name: String,
        val type: String,
        val authorized: Boolean,
        val online: Boolean,
        val revoked: Boolean
    )

    fun target(ctx: Context): TargetInfo? {
        val id = CompanionPrefs.targetDeviceId(ctx)
        if (id.isBlank()) return null
        val name = CompanionPrefs.targetName(ctx)
        val type = CompanionPrefs.targetDeviceType(ctx)
        var authorized = CompanionPrefs.pairCode(ctx).isNotBlank() // legacy bridge grant
        var online = false
        var revoked = false
        try {
            val arr = JSONArray(CompanionPrefs.devicesJson(ctx))
            for (i in 0 until arr.length()) {
                val d = arr.optJSONObject(i) ?: continue
                if (d.optString("id") != id) continue
                revoked = d.optBoolean("revoked", false)
                val granted = if (d.has("granted")) d.optBoolean("granted", false) else true
                authorized = authorized || (granted && !revoked)
                val seen = d.optString("last_seen_at", "")
                online = !revoked && seen.isNotBlank() && recent(seen)
                break
            }
        } catch (e: Exception) {}
        return TargetInfo(id, name, type, authorized && !revoked, online, revoked)
    }

    const val ONLINE_WINDOW_MS = 90_000L

    /**
     * Parses the authoritative server timestamp.
     *
     * The backend stores timestamptz, so last_seen_at arrives as UTC
     * ("2026-12-08T18:30:00.123456+00:00"). Parsing that text with a default
     * SimpleDateFormat treated it as local time; in UTC+4 every device looked
     * four hours stale, which is why the Android target card reported the
     * browser as offline while the website showed it online.
     */
    fun seenMillis(iso: String): Long {
        if (iso.isBlank()) return 0L
        var s = iso.trim().replace(' ', 'T')
        s = s.replace(Regex("([+-]\\d{2})(\\d{2})$"), "$1:$2")
        s = s.replace(Regex("([+-]\\d{2})$"), "$1:00")
        try { return java.time.OffsetDateTime.parse(s).toInstant().toEpochMilli() } catch (e: Exception) {}
        try { return java.time.Instant.parse(s).toEpochMilli() } catch (e: Exception) {}
        try {
            return java.time.LocalDateTime.parse(s.take(19)).toInstant(java.time.ZoneOffset.UTC).toEpochMilli()
        } catch (e: Exception) {}
        return 0L
    }

    fun isRecent(iso: String, windowMs: Long = ONLINE_WINDOW_MS): Boolean {
        val t = seenMillis(iso)
        return t > 0 && System.currentTimeMillis() - t < windowMs
    }

    /** Devices may report a heartbeat slightly early; this is the display window. */
    private fun recent(iso: String): Boolean = isRecent(iso)

    /** Recognition may run with a valid account even when no target is online. */
    fun canStartRecognition(ctx: Context): Boolean = SessionManager.hasSession(ctx)

    /** Remote execution requires an authorized target. Online is checked again at send time. */
    fun canDeliver(ctx: Context): Boolean {
        val t = target(ctx) ?: return false
        return t.authorized
    }

    fun statusLabel(ctx: Context): String {
        if (!SessionManager.hasSession(ctx)) return "Signed out"
        val t = target(ctx)
        return when {
            t == null -> "No target selected"
            t.revoked -> "Target revoked"
            !t.authorized -> "Authorization required"
            t.online -> t.name.ifBlank { "Target" }
            else -> "${t.name.ifBlank { "Target" }} · offline"
        }
    }
}
