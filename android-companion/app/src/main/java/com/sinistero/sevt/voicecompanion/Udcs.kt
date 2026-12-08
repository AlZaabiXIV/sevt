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

    private fun recent(iso: String): Boolean {
        return try {
            val t = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", java.util.Locale.US).parse(iso.take(19))
            t != null && System.currentTimeMillis() - t.time < 90_000
        } catch (e: Exception) { false }
    }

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
