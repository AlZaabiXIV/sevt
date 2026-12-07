package com.sinistero.sevt.voicecompanion

import android.content.Context
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** Device-local companion state. Secrets use SecureStore; preferences are plain. */
object CompanionPrefs {
    private const val PREFS = "sevt_voice_companion"
    private fun p(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun deviceId(ctx: Context): String {
        val p = p(ctx)
        var id = p.getString("deviceId", null)
        if (id.isNullOrBlank()) {
            id = try {
                Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ANDROID_ID)
            } catch (e: Exception) {
                UUID.randomUUID().toString()
            }
            if (id.isNullOrBlank()) id = UUID.randomUUID().toString()
            p.edit().putString("deviceId", id).apply()
        }
        return id!!
    }

    fun accessToken(ctx: Context): String? = SecureStore.get(ctx, "access")
    fun refreshToken(ctx: Context): String? = SecureStore.get(ctx, "refresh")
    fun setTokens(ctx: Context, access: String?, refresh: String?) {
        SecureStore.put(ctx, "access", access)
        SecureStore.put(ctx, "refresh", refresh)
    }
    fun tokenExpiresAt(ctx: Context): Long = p(ctx).getLong("tokenExpiresAt", 0L)
    fun setTokens(ctx: Context, access: String?, refresh: String?, expiresInSeconds: Long) {
        setTokens(ctx, access, refresh)
        p(ctx).edit().putLong("tokenExpiresAt", System.currentTimeMillis() + (expiresInSeconds.coerceAtLeast(60) * 1000)).apply()
    }
    fun clearSessionExpiry(ctx: Context) { p(ctx).edit().remove("tokenExpiresAt").apply() }

    fun userId(ctx: Context): String = p(ctx).getString("userId", "") ?: ""
    fun email(ctx: Context): String = p(ctx).getString("email", "") ?: ""
    fun setAccount(ctx: Context, userId: String, email: String) {
        p(ctx).edit().putString("userId", userId).putString("email", email).apply()
    }

    fun pairCode(ctx: Context): String = p(ctx).getString("pairCode", "") ?: ""
    fun setPairCode(ctx: Context, code: String) { p(ctx).edit().putString("pairCode", code).apply() }
    fun targetId(ctx: Context): String = p(ctx).getString("targetId", "") ?: ""
    fun targetName(ctx: Context): String = p(ctx).getString("targetName", "") ?: ""
    fun setTarget(ctx: Context, id: String, name: String) { p(ctx).edit().putString("targetId", id).putString("targetName", name).apply() }
    fun continuous(ctx: Context): Boolean = p(ctx).getBoolean("continuous", false)
    fun setContinuous(ctx: Context, on: Boolean) { p(ctx).edit().putBoolean("continuous", on).apply() }
    fun setupDone(ctx: Context): Boolean = p(ctx).getBoolean("setupDone", false)
    fun setSetupDone(ctx: Context, done: Boolean) { p(ctx).edit().putBoolean("setupDone", done).apply() }
    fun targetDeviceId(ctx: Context): String = p(ctx).getString("targetDeviceId", "") ?: ""
    fun targetDeviceType(ctx: Context): String = p(ctx).getString("targetDeviceType", "") ?: ""
    fun setTargetDevice(ctx: Context, id: String, name: String, type: String) {
        p(ctx).edit().putString("targetDeviceId", id).putString("targetName", name).putString("targetDeviceType", type).apply()
    }
    fun controllerKey(ctx: Context): String {
        val prefs = p(ctx)
        var k = prefs.getString("controllerKey", "") ?: ""
        if (k.isBlank()) { k = "ctrl-" + UUID.randomUUID().toString().replace("-", "") + System.currentTimeMillis().toString(36); prefs.edit().putString("controllerKey", k).apply() }
        return k
    }
    fun devicesJson(ctx: Context): String = p(ctx).getString("devicesJson", "[]") ?: "[]"
    fun setDevicesJson(ctx: Context, json: String) { p(ctx).edit().putString("devicesJson", json).apply() }

    fun standaloneNameEnabled(ctx: Context): Boolean = p(ctx).getBoolean("standaloneName", false)
    fun setStandaloneNameEnabled(ctx: Context, on: Boolean) { p(ctx).edit().putBoolean("standaloneName", on).apply() }

    fun ownerSource(ctx: Context): String = p(ctx).getString("ownerSource", "") ?: ""
    fun ownerAt(ctx: Context): Long = p(ctx).getLong("ownerAt", 0L)
    fun setOwner(ctx: Context, source: String, at: Long) {
        p(ctx).edit().putString("ownerSource", source).putLong("ownerAt", at).apply()
    }
    fun pendingRelaunch(ctx: Context): Boolean = p(ctx).getBoolean("pendingRelaunch", false)
    fun setPendingRelaunch(ctx: Context, on: Boolean) { p(ctx).edit().putBoolean("pendingRelaunch", on).apply() }
    fun autoRelaunchBlocked(ctx: Context): Boolean = p(ctx).getBoolean("autoRelaunchBlocked", false)
    fun setAutoRelaunchBlocked(ctx: Context, on: Boolean) { p(ctx).edit().putBoolean("autoRelaunchBlocked", on).apply() }


    // ---- IAUS 2.0 update lifecycle ----
    fun updateState(ctx: Context): String = p(ctx).getString("updateState", "idle") ?: "idle"
    fun setUpdateState(ctx: Context, state: String) { p(ctx).edit().putString("updateState", state).apply() }
    fun updateReminderAt(ctx: Context): Long = p(ctx).getLong("updateReminderAt", 0L)
    fun setUpdateReminderAt(ctx: Context, at: Long) { p(ctx).edit().putLong("updateReminderAt", at).apply() }
    fun updateLastCheckAt(ctx: Context): Long = p(ctx).getLong("updateLastCheckAt", 0L)
    fun setUpdateLastCheckAt(ctx: Context, at: Long) { p(ctx).edit().putLong("updateLastCheckAt", at).apply() }
    fun updateSuccessShown(ctx: Context): Boolean = p(ctx).getBoolean("updateSuccessShown", false)
    fun setUpdateSuccessShown(ctx: Context, v: Boolean) { p(ctx).edit().putBoolean("updateSuccessShown", v).apply() }
    fun lastInstalledVersionName(ctx: Context): String = p(ctx).getString("lastInstalledVersionName", "") ?: ""
    fun lastInstalledVersionCode(ctx: Context): Int = p(ctx).getInt("lastInstalledVersionCode", 0)
    fun setLastInstalledVersion(ctx: Context, name: String, code: Int) {
        p(ctx).edit().putString("lastInstalledVersionName", name).putInt("lastInstalledVersionCode", code).apply()
    }
    fun pendingInstall(ctx: Context): AppUpdater.PendingInstall? {
        val code = p(ctx).getInt("pendingVersionCode", 0)
        if (code <= 0) return null
        return AppUpdater.PendingInstall(
            code,
            p(ctx).getString("pendingVersionName", "") ?: "",
            p(ctx).getString("pendingApkPath", "") ?: "",
            p(ctx).getLong("pendingAt", 0L)
        )
    }
    fun setPendingInstall(ctx: Context, info: AppUpdater.PendingInstall) {
        p(ctx).edit()
            .putInt("pendingVersionCode", info.versionCode)
            .putString("pendingVersionName", info.versionName)
            .putString("pendingApkPath", info.path)
            .putLong("pendingAt", info.at)
            .apply()
    }
    fun clearPendingInstall(ctx: Context) {
        p(ctx).edit().remove("pendingVersionCode").remove("pendingVersionName")
            .remove("pendingApkPath").remove("pendingAt").apply()
    }
    fun updateLastResult(ctx: Context): String = p(ctx).getString("updateLastResult", "") ?: ""
    fun setUpdateLastResult(ctx: Context, r: String) { p(ctx).edit().putString("updateLastResult", r).apply() }

    fun lastKnownVersionCode(ctx: Context): Int = p(ctx).getInt("lastKnownVersionCode", 0)
    fun setLastKnownVersionCode(ctx: Context, code: Int) { p(ctx).edit().putInt("lastKnownVersionCode", code).apply() }
    fun hapticsEnabled(ctx: Context): Boolean = p(ctx).getBoolean("haptics", true)
    fun setHapticsEnabled(ctx: Context, on: Boolean) { p(ctx).edit().putBoolean("haptics", on).apply() }
    fun logTranscripts(ctx: Context): Boolean = p(ctx).getBoolean("logTranscripts", false)
    fun setLogTranscripts(ctx: Context, on: Boolean) { p(ctx).edit().putBoolean("logTranscripts", on).apply() }
    fun setPrefix(ctx: Context, prefix: String) {
        if (prefix in listOf("any", "hey", "hi", "hello")) p(ctx).edit().putString("prefix", prefix).apply()
    }

    fun assistantName(ctx: Context): String = p(ctx).getString("assistantName", "May") ?: "May"
    fun aliases(ctx: Context): List<String> {
        val raw = p(ctx).getString("aliases", "[]") ?: "[]"
        return try {
            val a = JSONArray(raw)
            (0 until a.length()).map { a.optString(it) }.filter { it.isNotBlank() }
        } catch (e: Exception) { emptyList() }
    }
    fun prefix(ctx: Context): String = p(ctx).getString("prefix", "hey") ?: "hey"
    fun setPersona(ctx: Context, name: String, aliases: List<String>, prefix: String) {
        p(ctx).edit()
            .putString("assistantName", name)
            .putString("aliases", JSONArray(aliases).toString())
            .putString("prefix", prefix)
            .apply()
    }

    fun settingsJson(ctx: Context): String = p(ctx).getString("settingsJson", "{}") ?: "{}"
    fun setSettingsJson(ctx: Context, json: String) { p(ctx).edit().putString("settingsJson", json).apply() }

    fun audioInput(ctx: Context): String = p(ctx).getString("audioInput", "phone") ?: "phone"
    fun setAudioInput(ctx: Context, value: String) { p(ctx).edit().putString("audioInput", value).apply() }

    fun applySettings(ctx: Context, data: JSONObject) {
        val persona = data.optJSONObject("siniPersona")
        if (persona != null) {
            val name = persona.optString("name", "May").ifBlank { "May" }
            val prefix = persona.optString("prefix", "hey").ifBlank { "hey" }
            val aliases = mutableListOf<String>()
            val arr = persona.optJSONArray("aliases")
            if (arr != null) for (i in 0 until arr.length()) {
                val s = arr.optString(i).trim()
                if (s.isNotEmpty() && !aliases.contains(s)) aliases.add(s)
            }
            setPersona(ctx, name, aliases, prefix)
        }
        setSettingsJson(ctx, data.toString())
        // The active command target is chosen on THIS device and is never taken
        // from the account-wide settings row: that row is shared by every
        // signed-in browser, which previously re-pointed the phone at whichever
        // browser saved last (observed: the Main PC). Only the IVSA owner hint
        // is still read from the bridge.
        val bridge = data.optJSONObject("voiceBridge")
        if (bridge != null) {
            val owner = bridge.optJSONObject("owner")
            if (owner != null) {
                setOwner(ctx, owner.optString("source", ""), owner.optLong("at", 0L))
            }
        }
    }

    fun wakePhrases(ctx: Context): List<String> {
        val prefixes = if (prefix(ctx) == "any") listOf("hey", "hi", "hello") else listOf(prefix(ctx))
        val names = listOf(assistantName(ctx)) + aliases(ctx)
        val out = mutableListOf<String>()
        for (pre in prefixes) for (n in names) {
            if (n.isBlank()) continue
            val p = pre.replaceFirstChar { if (it.isLowerCase()) it.titlecase() else it.toString() }
            out.add("$p, $n!")
        }
        return out
    }

    fun clearAccount(ctx: Context) {
        SecureStore.remove(ctx, "access")
        SecureStore.remove(ctx, "refresh")
        p(ctx).edit().remove("userId").remove("email").remove("pairCode").remove("settingsJson")
            .remove("targetId").remove("targetName").remove("continuous").remove("setupDone").apply()
        SecureStore.remove(ctx, "deviceToken")
    }

    fun activity(ctx: Context): List<JSONObject> {
        val raw = p(ctx).getString("activity", "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw); (0 until arr.length()).map { arr.getJSONObject(it) }
        } catch (e: Exception) { emptyList() }
    }
    fun addActivity(ctx: Context, entry: JSONObject) {
        val list = activity(ctx).toMutableList()
        list.add(0, entry)
        while (list.size > 50) list.removeAt(list.size - 1)
        p(ctx).edit().putString("activity", JSONArray(list).toString()).apply()
    }
    fun clearActivity(ctx: Context) { p(ctx).edit().remove("activity").apply() }
}
