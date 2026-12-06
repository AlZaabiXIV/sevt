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

    fun userId(ctx: Context): String = p(ctx).getString("userId", "") ?: ""
    fun email(ctx: Context): String = p(ctx).getString("email", "") ?: ""
    fun setAccount(ctx: Context, userId: String, email: String) {
        p(ctx).edit().putString("userId", userId).putString("email", email).apply()
    }

    fun pairCode(ctx: Context): String = p(ctx).getString("pairCode", "") ?: ""
    fun setPairCode(ctx: Context, code: String) { p(ctx).edit().putString("pairCode", code).apply() }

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
        p(ctx).edit().remove("userId").remove("email").remove("pairCode").remove("settingsJson").apply()
    }
}
