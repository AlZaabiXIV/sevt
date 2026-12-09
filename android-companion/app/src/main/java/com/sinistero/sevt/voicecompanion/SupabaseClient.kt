package com.sinistero.sevt.voicecompanion

import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

data class Session(val accessToken: String, val refreshToken: String, val userId: String, val email: String, val expiresIn: Long = 3600)

object SupabaseClient {
    private const val TIMEOUT = 15000

    private fun request(
        method: String, path: String, body: String?, access: String?, extra: Map<String, String> = emptyMap()
    ): Pair<Int, String> {
        val url = URL(Config.SUPABASE_URL + path)
        val c = url.openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = TIMEOUT
        c.readTimeout = TIMEOUT
        c.setRequestProperty("apikey", Config.SUPABASE_ANON)
        c.setRequestProperty("Content-Type", "application/json")
        if (access != null) c.setRequestProperty("Authorization", "Bearer $access")
        for ((k, v) in extra) c.setRequestProperty(k, v)
        if (body != null) {
            c.doOutput = true
            OutputStreamWriter(c.outputStream, Charsets.UTF_8).use { it.write(body) }
        }
        val code = c.responseCode
        val stream = if (code in 200..299) c.inputStream else c.errorStream
        val text = stream?.let {
            BufferedReader(InputStreamReader(it, Charsets.UTF_8)).use { r -> r.readText() }
        } ?: ""
        c.disconnect()
        return code to text
    }

    fun emailForUsername(username: String): Result<String> = try {
        val body = JSONObject().put("uname", username).toString()
        val (code, text) = request("POST", "/rest/v1/rpc/email_for_username", body, null)
        if (code !in 200..299) throw IllegalStateException("Invalid account or password")
        val mail = try { JSONObject(text).optString("email_for_username", text.trim('"')) } catch (e: Exception) { text.trim('"') }
        if (mail.isBlank() || !mail.contains('@')) throw IllegalStateException("Invalid account or password")
        Result.success(mail)
    } catch (e: Exception) { Result.failure(e) }

    /** Secure identifier sign-in via the auth-identifier Edge Function.
     *  The function resolves a username server-side and never returns an email.
     *  Falls back to the legacy flow when the function is not deployed yet. */
    fun signInWithIdentifier(identifier: String, password: String): Result<Session> {
        if (identifier.isBlank() || password.isBlank()) {
            return Result.failure(IllegalStateException("Invalid username or password. Please try again."))
        }
        val id = identifier.trim()
        try {
            val body = JSONObject().put("identifier", id).put("password", password).toString()
            val (code, text) = request("POST", "/functions/v1/auth-identifier", body, Config.SUPABASE_ANON,
                mapOf("apikey" to Config.SUPABASE_ANON))
            if (code in 200..299) {
                val o = JSONObject(text)
                val user = o.optJSONObject("user")
                val access = o.optString("access_token")
                val refresh = o.optString("refresh_token")
                val uid = user?.optString("id") ?: ""
                val mail = user?.optString("email") ?: ""
                if (access.isNotBlank() && uid.isNotBlank()) return Result.success(Session(access, refresh, uid, mail, o.optLong("expires_in", 3600L)))
                return Result.failure(IllegalStateException("Sign in response was incomplete."))
            }
            if (code == 401 || code == 400) {
                return Result.failure(IllegalStateException("Invalid username or password. Please try again."))
            }
            if (code == 429) {
                return Result.failure(IllegalStateException("Too many attempts. Please wait and try again."))
            }
            // 404/501/5xx: the function is not deployed yet — use the legacy path.
        } catch (e: Exception) {
            // Network/parse problem: fall through to the legacy path.
        }
        val emailRes = if (id.contains("@")) Result.success(id) else emailForUsername(id)
        return emailRes.fold({ mail -> signIn(mail, password) }, { Result.failure(it) })
    }

    fun signIn(email: String, password: String): Result<Session> = try {
        val body = JSONObject().put("email", email).put("password", password).toString()
        val (code, text) = request("POST", "/auth/v1/token?grant_type=password", body, null)
        if (code !in 200..299) throw IllegalStateException(errorMessage(text, "Sign in failed"))
        val o = JSONObject(text)
        val user = o.optJSONObject("user")
        val access = o.optString("access_token")
        val refresh = o.optString("refresh_token")
        val id = user?.optString("id") ?: ""
        val mail = user?.optString("email") ?: email
        if (access.isBlank() || id.isBlank()) throw IllegalStateException("Sign in response was incomplete.")
        Result.success(Session(access, refresh, id, mail, o.optLong("expires_in", 3600L)))
    } catch (e: Exception) { Result.failure(e) }

    fun refresh(refreshToken: String): Result<Session> = try {
        val body = JSONObject().put("refresh_token", refreshToken).toString()
        val (code, text) = request("POST", "/auth/v1/token?grant_type=refresh_token", body, null)
        if (code !in 200..299) throw IllegalStateException(errorMessage(text, "Session refresh failed"))
        val o = JSONObject(text)
        val user = o.optJSONObject("user")
        Result.success(Session(o.optString("access_token"), o.optString("refresh_token"), user?.optString("id") ?: "", user?.optString("email") ?: "", o.optLong("expires_in", 3600L)))
    } catch (e: Exception) { Result.failure(e) }

    fun fetchSettings(access: String, userId: String): Result<JSONObject> = try {
        val (code, text) = request("GET", "/rest/v1/user_settings?user_id=eq.$userId&select=data", null, access)
        if (code !in 200..299) throw IllegalStateException(errorMessage(text, "Could not read account settings"))
        val arr = JSONArray(if (text.isBlank()) "[]" else text)
        val data = if (arr.length() > 0) arr.getJSONObject(0).optJSONObject("data") ?: JSONObject() else JSONObject()
        Result.success(data)
    } catch (e: Exception) { Result.failure(e) }

    fun insertRow(access: String, userId: String, kind: String, label: String, extra: Map<String, Any?> = emptyMap()): Result<Unit> = try {
        val body = JSONObject()
            .put("user_id", userId)
            .put("kind", kind)
            .put("label", label)
        for ((k, v) in extra) body.put(k, v)
        val payload = body.toString()
        val (code, text) = request(
            "POST", "/rest/v1/nav_requests", payload, access,
            mapOf("Prefer" to "return=minimal")
        )
        if (code !in 200..299) throw IllegalStateException(errorMessage(text, "Could not deliver command"))
        Result.success(Unit)
    } catch (e: Exception) { Result.failure(e) }

    fun sendVoice(
        access: String, userId: String, command: String, deviceId: String, code: String,
        commandId: String, targetId: String, targetDeviceId: String, interactionId: String
    ): Result<Unit> {
        val label = JSONObject()
            .put("v", 2)
            .put("id", commandId)
            .put("command", command)
            .put("targetId", targetId)
            .put("targetDeviceId", targetDeviceId)
            .put("interactionId", interactionId)
            .put("deviceId", deviceId)
            .put("code", code)
            .put("ts", System.currentTimeMillis())
            .put("label", "SEVT AI Voice Companion")
            .toString()
        val extra = HashMap<String, Any?>()
        if (targetDeviceId.isNotBlank()) {
            extra["target_device_id"] = targetDeviceId
            extra["interaction_id"] = interactionId
            extra["expires_at"] = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US)
                .apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }
                .format(java.util.Date(System.currentTimeMillis() + 30_000))
        }
        return insertRow(access, userId, "voice", label, extra)
    }

    // ---- ITDM device registry ----
    private fun rpc(access: String, name: String, args: JSONObject): Pair<Int, String> {
        val (code, text) = request("POST", "/rest/v1/rpc/" + name, args.toString(), access)
        return code to text
    }

    fun itdmRegister(access: String, key: String, name: String, type: String): JSONObject? = try {
        val (code, text) = rpc(access, "itdm_register_device", JSONObject()
            .put("p_key", key).put("p_name", name).put("p_type", type).put("p_platform", "android"))
        if (code !in 200..299) null else {
            val arr = JSONArray(if (text.isBlank()) "[]" else text)
            if (arr.length() > 0) arr.getJSONObject(0) else null
        }
    } catch (e: Exception) { null }

    fun itdmList(access: String, controllerKey: String): JSONArray? = try {
        val (code, text) = rpc(access, "itdm_list_devices", JSONObject().put("p_controller_key", controllerKey))
        if (code !in 200..299) null else JSONArray(if (text.isBlank()) "[]" else text)
    } catch (e: Exception) { null }

    fun itdmRedeem(access: String, code6: String, controllerKey: String): Result<JSONObject> = try {
        val (code, text) = rpc(access, "itdm_redeem_code", JSONObject().put("p_code", code6).put("p_controller_key", controllerKey))
        if (code !in 200..299) throw IllegalStateException(errorMessage(text, "Pairing failed"))
        val arr = JSONArray(if (text.isBlank()) "[]" else text)
        if (arr.length() == 0) throw IllegalStateException("Pairing failed")
        Result.success(arr.getJSONObject(0))
    } catch (e: Exception) { Result.failure(e) }

    fun itdmRename(access: String, id: String, name: String): Boolean = try {
        val (code, text) = rpc(access, "itdm_rename_device", JSONObject().put("p_id", id).put("p_name", name))
        code in 200..299 && text.trim() == "true"
    } catch (e: Exception) { false }

    fun itdmRevoke(access: String, id: String): Boolean = try {
        val (code, text) = rpc(access, "itdm_revoke_device", JSONObject().put("p_device_id", id))
        code in 200..299 && text.trim() == "true"
    } catch (e: Exception) { false }

    fun itdmTargetReady(access: String, deviceId: String): Boolean = try {
        val (code, text) = rpc(access, "itdm_target_ready", JSONObject().put("p_device_id", deviceId))
        code in 200..299 && text.trim() == "true"
    } catch (e: Exception) { false }

    fun itdmCancel(access: String, id: String): Boolean = try {
        val (code, text) = rpc(access, "itdm_cancel_command", JSONObject().put("p_id", id))
        code in 200..299 && text.trim() == "true"
    } catch (e: Exception) { false }

    fun itdmHeartbeat(access: String, key: String): Boolean = try {
        val (code, text) = rpc(access, "itdm_heartbeat", JSONObject().put("p_key", key))
        code in 200..299 && text.trim() == "true"
    } catch (e: Exception) { false }

    fun sendPresence(access: String, userId: String, deviceId: String, code: String, targetId: String, listening: Boolean): Result<Unit> {
        val payload = JSONObject()
            .put("v", 1)
            .put("deviceId", deviceId)
            .put("targetId", targetId)
            .put("code", code)
            .put("listening", listening)
            .put("label", "SEVT AI Voice Companion")
            .put("ts", System.currentTimeMillis())
            .toString()
        return insertRow(access, userId, "voice-presence", payload)
    }

    data class VoiceAck(val status: String, val message: String)

    fun latestAck(access: String, userId: String, commandId: String): VoiceAck? {
        return try {
            val (code, text) = request("GET", "/rest/v1/nav_requests?user_id=eq.$userId&kind=eq.voice-ack&order=created_at.desc&limit=8", null, access)
            if (code !in 200..299) return null
            val arr = JSONArray(if (text.isBlank()) "[]" else text)
            for (i in 0 until arr.length()) {
                val row = arr.getJSONObject(i)
                val label = row.optString("label")
                val o = try { JSONObject(label) } catch (e: Exception) { continue }
                if (o.optString("commandId") == commandId) {
                    return VoiceAck(o.optString("status"), o.optString("message").trim().take(600))
                }
            }
            null
        } catch (e: Exception) { null }
    }

    /** Universal AI Integration Hub gateway. The same protected backend the
     *  website uses, so Android never keeps a second AI architecture. */
    fun hub(access: String, action: String, body: JSONObject = JSONObject()): Result<JSONObject> = try {
        val payload = JSONObject(body.toString()).put("action", action).toString()
        val (code, text) = request("POST", "/functions/v1/ai-hub", payload, access)
        val o = try { JSONObject(text.ifBlank { "{}" }) } catch (e: Exception) { JSONObject().put("error", text.take(200)) }
        if (code in 200..299) Result.success(o)
        else Result.failure(IllegalStateException(o.optString("error").ifBlank { o.optString("result", "Request failed (HTTP $code)") }))
    } catch (e: Exception) { Result.failure(e) }

    private fun errorMessage(text: String, fallback: String): String {
        return try {
            val o = JSONObject(text)
            o.optString("msg").ifBlank { o.optString("message", fallback) }
        } catch (e: Exception) { fallback }
    }
}
