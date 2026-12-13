package com.sinistero.sevt.voicecompanion

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import org.json.JSONObject
import org.vosk.Model
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

class VoiceService : Service() {
    companion object {
        const val ACTION_START = "com.sinistero.sevt.voicecompanion.START"
        const val ACTION_STOP = "com.sinistero.sevt.voicecompanion.STOP"
        const val ACTION_REFRESH = "com.sinistero.sevt.voicecompanion.REFRESH"
        const val ACTION_PTT_START = "com.sinistero.sevt.voicecompanion.PTT_START"
        const val ACTION_PTT_STOP = "com.sinistero.sevt.voicecompanion.PTT_STOP"
        /** Diagnostic submission that uses the same production path as speech. */
        const val ACTION_TEST_COMMAND = "com.sinistero.sevt.voicecompanion.TEST_COMMAND"
        const val EXTRA_COMMAND = "command"
        const val CHANNEL = "sevt_voice_companion"
        const val NOTIFICATION_ID = 4201

        @Volatile var status: String = "Stopped"
        @Volatile var lastHeard: String = ""
        @Volatile var lastCommand: String = ""
        @Volatile var lastAck: String = ""
        @Volatile var running: Boolean = false
        @Volatile var paired: Boolean = false
        @Volatile var account: String = ""
        @Volatile var bluetoothInfo: String = ""
        @Volatile var engineMode: String = ""
        @Volatile var error: String = ""
        @Volatile var listening: Boolean = false
        @Volatile var continuous: Boolean = false
        @Volatile var pttActive: Boolean = false
        @Volatile var level: Float = 0f
        @Volatile var modelState: String = "unknown"
        @Volatile var visualState: String = "disabled"
    }

    private val main = Handler(Looper.getMainLooper())
    private var model: Model? = null
    private var engine: VoskEngine? = null
    private var accessToken = ""
    private var refreshToken = ""
    private var userId = ""
    private var pairCode = ""
    private var targetId = ""
    private var deviceId = ""
    private var scheduler: ScheduledExecutorService? = null
    private var awakenUntil = 0L
    private var lastFinal = ""
    private var lastFinalAt = 0L
    private var pttBuffer = StringBuilder()
    private var continuousBeforePtt = false
    private var restartCount = 0
    private var stopping = false
    @Volatile private var replyGeneration = 0

    override fun onCreate() {
        super.onCreate()
        createChannel()
        VoiceCues.prepare(this)
        reloadPrefs()
        modelState = if (ModelManager.isInstalled(this)) "ready" else "missing"
        DiagLog.add("SYSTEM", "Companion service created; model=$modelState")
    }

    private fun reloadPrefs() {
        deviceId = CompanionPrefs.deviceId(this)
        accessToken = CompanionPrefs.accessToken(this) ?: ""
        refreshToken = CompanionPrefs.refreshToken(this) ?: ""
        userId = CompanionPrefs.userId(this)
        pairCode = CompanionPrefs.pairCode(this)
        targetId = CompanionPrefs.targetId(this)
        account = CompanionPrefs.email(this)
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> { stopByUser(); return START_NOT_STICKY }
            ACTION_PTT_START -> startPtt()
            ACTION_PTT_STOP -> finishPtt()
            ACTION_REFRESH -> refreshConfig()
            ACTION_TEST_COMMAND -> {
                val text = intent.getStringExtra(EXTRA_COMMAND).orEmpty().trim()
                if (text.isEmpty()) { stopSelf(); return START_NOT_STICKY }
                startInForeground()
                account = CompanionPrefs.email(this)
                running = true
                status = "Diagnostic command"
                sendCommand(text, "Diagnostic test")
                main.postDelayed({ if (!continuous && !pttActive) stopEverything("Test command finished") }, 14000)
            }
            else -> startContinuous()
        }
        return START_NOT_STICKY
    }

    private fun prerequisites(): String? {
        reloadPrefs()
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return "Microphone permission denied"
        if (userId.isBlank() || !SessionManager.hasSession(this)) return "Sign in required"
        if (CompanionPrefs.targetDeviceId(this).isBlank()) return "Select a command target"
        if (!ModelManager.isInstalled(this)) return "Recognition model required"
        return null
    }

    private fun startContinuous() {
        val problem = prerequisites()
        if (problem != null) {
            error = problem; status = problem; running = false
            DiagLog.add("MIC", problem, "ERROR"); stopSelf(); return
        }
        startInForeground()
        running = true; stopping = false; paired = true; continuous = true; pttActive = false
        error = ""; visualState = "initializing"
        account = CompanionPrefs.email(this)
        status = "Starting local recognition"
        DiagLog.add("SYSTEM", "Continuous listening start requested")
        refreshConfig(); startScheduler()
        ensureModelAndStart(true)
    }

    private fun startPtt() {
        replyGeneration++
        VoiceReplies.interrupt()
        val problem = prerequisites()
        if (problem != null) { error = problem; status = problem; visualState = "error"; DiagLog.add("MIC", problem, "ERROR"); return }
        startInForeground()
        continuousBeforePtt = continuous
        running = true; stopping = false; paired = true; pttActive = true; continuous = false
        error = ""; visualState = "ptt"
        pttBuffer = StringBuilder()
        stopEngine(false)
        status = "Push-to-Talk — release to send"
        DiagLog.add("PTT", "Push-to-Talk started")
        ensureModelAndStart(false)
    }

    private fun finishPtt() {
        if (!pttActive) return
        visualState = "processing"
        // Stopping Vosk delivers its final transcript synchronously.
        stopEngine(true)
        pttActive = false
        val text = pttBuffer.toString().trim()
        if (isStopListening(text)) { stopByUser(); return }
        if (text.isNotBlank()) sendCommand(text, "Push-to-Talk") else {
            lastAck = "no speech"; status = "Push-to-Talk ended with no speech"
            visualState = if (continuousBeforePtt) "listening" else "disabled"
            DiagLog.add("PTT", "Released without speech; nothing sent", "WARN")
        }
        if (continuousBeforePtt) {
            continuous = true
            main.postDelayed({ if (running && !stopping) { status = "Returning to wake standby"; ensureModelAndStart(true) } }, 650)
        } else {
            main.postDelayed({ if (running && !stopping && !pttActive) stopEverything("Push-to-Talk complete") }, 1300)
        }
    }

    private fun stopEngine(finalize: Boolean) {
        listening = false
        val e = engine; engine = null
        try { e?.stop(finalize); e?.close() } catch (ex: Exception) {}
        level = 0f
    }

    private fun ensureModelAndStart(continuousMode: Boolean) {
        modelState = if (ModelManager.isInstalled(this)) "ready" else "missing"
        if (modelState != "ready") {
            status = "Recognition model required"; error = status
            DiagLog.add("MODEL", "Recognition model is not installed", "ERROR")
            stopEverything("Model required")
            return
        }
        if (model != null) { startEngine(continuousMode); return }
        status = "Loading local recognition model"
        DiagLog.add("MODEL", "Loading local Vosk model")
        Thread {
            try {
                val m = Model(ModelManager.modelDir(this).absolutePath)
                main.post {
                    model = m
                    DiagLog.add("MODEL", "Local recognition model loaded")
                    startEngine(continuousMode)
                }
            } catch (e: Exception) {
                error = e.message ?: "Model load failed"
                status = "Recognition model failed to load"
                DiagLog.add("MODEL", error, "ERROR")
                stopEverything("Model load failed")
            }
        }.start()
    }

    private fun startEngine(continuousMode: Boolean) {
        if (!running || stopping) return
        stopEngine(false)
        val m = model ?: return
        val e = VoskEngine(m, object : VoskEngine.Listener {
            override fun onLevel(l: Float) { level = l }
            override fun onPartial(text: String) {
                if (continuousMode && VoiceReplies.speaking) return
                lastHeard = text
                if (!pttActive) {
                    val w = matchWake(text)
                    if (w.matched) status = "Wake phrase detected: ${w.matchedPhrase}"
                } else status = "Push-to-Talk — listening"
            }
            override fun onFinal(text: String) {
                if (continuousMode && VoiceReplies.speaking) return
                lastHeard = text
                if (pttActive) { if (text.isNotBlank()) pttBuffer.append(' ').append(text); return }
                handleContinuousFinal(text)
            }
            override fun onError(message: String) {
                error = message; DiagLog.add("VOICE", message, "ERROR")
                if (running && !stopping) scheduleRestart()
            }
            override fun onStopped() {
                listening = false
                if (running && !stopping && !pttActive) scheduleRestart()
            }
        })
        engine = e
        e.prepare(); e.start()
        listening = true; engineMode = "Vosk local"
        visualState = if (continuousMode) "listening" else "ptt"
        restartCount = 0
        status = if (continuousMode) "Listening — wake phrase for " + CompanionPrefs.assistantName(this) else "Push-to-Talk — release to send"
        DiagLog.add("VOICE", if (continuousMode) "Local wake listening active" else "Push-to-Talk capture active")
        updateNotification()
    }

    private fun handleContinuousFinal(text: String) {
        val now = System.currentTimeMillis()
        if (text == lastFinal && now - lastFinalAt < 1200) return
        lastFinal = text; lastFinalAt = now
        val w = matchWake(text)
        if (isStopListening(if (w.matched) w.command else text)) {
            main.post { if (running && continuous && !pttActive) stopByUser() }
            return
        }
        if (w.matched) {
            playWakeFeedback()
            awakenUntil = now + 15000
            val cmd = w.command.trim()
            if (cmd.isNotBlank()) {
                DiagLog.add("WAKE", "Wake phrase '${w.matchedPhrase}' matched (${w.method}) with command: $cmd")
                sendCommand(cmd, "Wake phrase"); awakenUntil = 0
            } else {
                DiagLog.add("WAKE", "Wake phrase '${w.matchedPhrase}' detected (${w.method}); waiting for command")
                status = "Wake phrase detected — listening for command"
            }
            return
        }
        if (now < awakenUntil) {
            val cmd = text.trim()
            if (cmd.isNotBlank()) {
                DiagLog.add("VOICE", "Command recognized in wake window: $cmd")
                sendCommand(cmd, "Wake phrase"); awakenUntil = 0
            }
        } else {
            val trimmed = text.trim()
            if (trimmed.isNotBlank()) {
                DiagLog.add("VOICE", "Heard in standby: \"$trimmed\" (no wake match)")
            }
            status = "Listening — wake phrase for " + CompanionPrefs.assistantName(this)
        }
    }

    private fun scheduleRestart() {
        if (!running || stopping || pttActive) return
        if (restartCount >= 3) {
            error = "Recognition stopped and did not recover"; status = "Recognition error"
            DiagLog.add("VOICE", error, "ERROR")
            stopEverything("Recognition failed")
            return
        }
        restartCount++
        val delay = 1500L * restartCount
        status = "Recovering recognition (attempt $restartCount/3)"
        DiagLog.add("VOICE", "Recovery attempt $restartCount in ${delay}ms", "WARN")
        main.postDelayed({ if (running && !stopping && !pttActive) startEngine(true) }, delay)
    }

    private fun startScheduler() {
        scheduler?.shutdownNow()
        scheduler = Executors.newSingleThreadScheduledExecutor()
        scheduler?.scheduleWithFixedDelay({ sendPresence(true) }, 0, 30, TimeUnit.SECONDS)
        scheduler?.scheduleWithFixedDelay({ refreshConfig() }, 60, 60, TimeUnit.SECONDS)
    }

    private fun refreshConfig() {
        if (userId.isBlank()) return
        val token = authToken()
        if (token.isBlank()) return
        Thread {
            var result = SupabaseClient.fetchSettings(token, userId)
            if (result.isFailure && refreshSession()) result = SupabaseClient.fetchSettings(authToken(), userId)
            result.onSuccess { data ->
                CompanionPrefs.applySettings(this, data)
                val bridge = data.optJSONObject("voiceBridge")
                val serverCode = bridge?.optString("code") ?: ""
                val serverTarget = bridge?.optString("targetId") ?: ""
                if (pairCode.isNotBlank() && (serverCode.isBlank() || serverCode != pairCode)) {
                    error = "Pairing revoked by SEVT"; status = "Pairing revoked"; paired = false
                    DiagLog.add("PAIR", error, "WARN")
                    main.post { stopEverything("Pairing revoked") }; return@onSuccess
                }
                if (pairCode.isNotBlank() && serverTarget.isNotBlank() && serverTarget != targetId) {
                    error = "Pairing target changed"; status = "Pairing revoked"; paired = false
                    DiagLog.add("PAIR", error, "WARN")
                    main.post { stopEverything("Pairing target changed") }; return@onSuccess
                }
                paired = true
                val name = CompanionPrefs.assistantName(this)
                status = if (listening) "Listening — wake phrase for $name" else "Ready"
                refreshBluetooth()
                updateNotification()
            }.onFailure { e ->
                error = e.message ?: "Settings unavailable"
                status = "Connection issue — retrying"
                DiagLog.add("SYNC", error, "WARN")
            }
        }.start()
    }

    private fun refreshBluetooth() {
        try {
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val names = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
                .mapNotNull { it.productName?.toString()?.takeIf { n -> n.isNotBlank() } }.distinct()
            bluetoothInfo = if (names.isEmpty()) "No output route reported" else names.joinToString(", ").take(160)
        } catch (e: Exception) { bluetoothInfo = "Bluetooth status unavailable" }
    }

    private fun stopByUser() {
        replyGeneration++
        VoiceReplies.interrupt()
        if (running || listening) VoiceCues.play(this, VoiceCues.Cue.STOP)
        stopEverything("Stopped listening")
    }

    private fun stopEverything(reason: String) {
        stopping = true; running = false; listening = false; continuous = false; pttActive = false
        status = reason; paired = false
        visualState = if (error.isNotBlank()) "error" else "disabled"
        sendPresence(false)
        stopEngine(false)
        try { model?.close() } catch (e: Exception) {}
        model = null
        scheduler?.shutdownNow(); scheduler = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        DiagLog.add("SYSTEM", reason)
        stopSelf()
    }

    override fun onDestroy() {
        try { if (running) sendPresence(false) } catch (e: Exception) {}
        running = false
        stopEngine(false)
        try { model?.close() } catch (e: Exception) {}
        model = null
        scheduler?.shutdownNow(); scheduler = null
        super.onDestroy()
    }

    private fun sendPresence(isListening: Boolean) {
        if (userId.isBlank() || targetId.isBlank()) return
        val token = authToken()
        if (token.isBlank()) return
        var result = SupabaseClient.sendPresence(token, userId, deviceId, pairCode, targetId, isListening)
        if (result.isFailure) {
            if (refreshSession()) result = SupabaseClient.sendPresence(authToken(), userId, deviceId, pairCode, targetId, isListening)
        }
        if (result.isFailure) DiagLog.add("BRIDGE", result.exceptionOrNull()?.message ?: "Presence failed", "WARN")
    }

    private fun refreshSession(): Boolean {
        val t = SessionManager.ensure(this, force = true)
        if (t.isNullOrBlank()) return false
        accessToken = t
        refreshToken = CompanionPrefs.refreshToken(this) ?: ""
        return true
    }

    /** Returns a renewed access token when available; syncs the local copy. */
    private fun authToken(): String {
        val t = SessionManager.ensure(this) ?: accessToken
        if (t.isNotBlank()) accessToken = t
        return t
    }

    private fun sendCommand(command: String, source: String) {
        val trimmed = command.trim()
        if (trimmed.isBlank()) return
        val generation = replyGeneration
        val commandId = UUID.randomUUID().toString()
        val interactionId = UUID.randomUUID().toString()
        val targetDev = CompanionPrefs.targetDeviceId(this)
        lastCommand = trimmed
        status = "Sending command"
        visualState = "processing"
        DiagLog.add("BRIDGE", if (CompanionPrefs.logTranscripts(this)) "Command accepted: $trimmed" else "Command accepted for delivery")
        val entry = JSONObject().put("id", commandId).put("at", System.currentTimeMillis())
            .put("command", trimmed).put("source", source)
            .put("target", CompanionPrefs.targetName(this)).put("status", "Sending")
        CompanionPrefs.addActivity(this, entry)
        Thread {
            val liveToken = authToken()
            if (liveToken.isBlank()) {
                lastAck = "sign in required"; status = "Sign-in Required"; visualState = "error"
                updateActivity(commandId, "Failed"); updateNotification(); return@Thread
            }
            // A display name is a mutable label, never an identity. If the
            // selected registration no longer exists, the command is refused
            // and the owner is told to reselect: nothing is redirected to
            // another device, and no authorization is transferred by name.
            var resolvedDev = targetDev
            if (resolvedDev.isNotBlank()) {
                val list = try { SupabaseClient.itdmList(liveToken, CompanionPrefs.controllerKey(this)) } catch (e: Exception) { null }
                var exists = false
                if (list != null) {
                    for (i in 0 until list.length()) {
                        val d = list.optJSONObject(i) ?: continue
                        if (d.optBoolean("revoked", false)) continue
                        if (d.optString("id") == resolvedDev) { exists = true; break }
                    }
                }
                if (!exists) {
                    lastAck = "target missing"
                    status = "Selected Main PC registration is no longer available"
                    visualState = "error"
                    DiagLog.add("TARGET", "Refused: selected target id is absent from the current device list", "ERROR")
                    updateActivity(commandId, "Target missing")
                    updateNotification()
                    return@Thread
                }
            }
            // An interactive command must not be queued for an unavailable
            // target. Check readiness first; if it is not ready, do not submit.
            if (!SupabaseClient.itdmTargetReady(liveToken, resolvedDev)) {
                lastAck = "target unavailable"
                status = "Selected Target Unavailable"
                visualState = "error"
                DiagLog.add("BRIDGE", "Target not ready; command not submitted", "WARN")
                updateActivity(commandId, "Target unavailable")
                updateNotification()
                return@Thread
            }
            var result = SupabaseClient.sendVoice(liveToken, userId, trimmed, deviceId, pairCode, commandId, targetId, resolvedDev, interactionId)
            if (result.isFailure && refreshSession()) result = SupabaseClient.sendVoice(authToken(), userId, trimmed, deviceId, pairCode, commandId, targetId, resolvedDev, interactionId)
            result.onSuccess {
                // A successful insert is submission, not delivery. The target
                // reports what actually happened; until then the state stays
                // honest and no execution is claimed.
                status = "Sent to target — awaiting confirmation"
                lastAck = "sent"
                visualState = "success"
                DiagLog.add("BRIDGE", "Command submitted; awaiting target acknowledgement")
                updateActivity(commandId, "Sent")
                updateNotification()
                var ack: SupabaseClient.VoiceAck? = null
                val deadline = System.currentTimeMillis() + 12000
                var targetLost = false
                while (ack == null && System.currentTimeMillis() < deadline && !targetLost) {
                    Thread.sleep(1000)
                    ack = SupabaseClient.latestAck(authToken(), userId, commandId)
                    if (ack == null) {
                        val stillReady = try { SupabaseClient.itdmTargetReady(authToken(), resolvedDev) } catch (ex: Exception) { true }
                        if (!stillReady) targetLost = true
                    }
                }
                if (ack != null) {
                    lastAck = ack.status
                    status = ack.message.ifBlank { "Command " + ack.status }
                    updateActivity(commandId, ack.status.replaceFirstChar { it.titlecase(Locale.US) }, ack.message)
                    val reply = ack.message
                    if (generation == replyGeneration && !pttActive) {
                        VoiceCues.play(applicationContext, VoiceCues.Cue.REPLY) {
                            if (generation == replyGeneration && !pttActive) VoiceReplies.speak(applicationContext, reply)
                        }
                    }
                    DiagLog.add("ACK", "Target acknowledgement: ${ack.status}")
                } else if (targetLost) {
                    status = "Target went offline — not executed"
                    lastAck = "target-offline"
                    visualState = "error"
                    updateActivity(commandId, "Target offline")
                    DiagLog.add("ACK", "No acknowledgement; target left the ready state", "WARN")
                } else {
                    status = "Awaiting target confirmation"
                    lastAck = "awaiting"
                    updateActivity(commandId, "Awaiting target")
                    DiagLog.add("ACK", "No acknowledgement within 12 s", "WARN")
                }
                if (continuous && !pttActive) main.postDelayed({
                    if (running && continuous && !pttActive) {
                        visualState = "listening"
                        status = "Listening — wake phrase for " + CompanionPrefs.assistantName(this)
                    }
                }, 900)
            }.onFailure { e ->
                // Never leave an addressed command pending for a late reconnect.
                try { SupabaseClient.itdmCancel(authToken(), commandId) } catch (ex: Exception) {}
                error = e.message ?: "Delivery failed"
                status = "Command not delivered"
                visualState = "error"
                updateActivity(commandId, "Failed")
                DiagLog.add("BRIDGE", "Delivery failed: ${e.message}", "ERROR")
            }
            updateNotification()
        }.start()
    }

    private fun updateActivity(id: String, statusText: String, reply: String = "") {
        val list = CompanionPrefs.activity(this).map {
            if (it.optString("id") == id) JSONObject(it.toString()).put("status", statusText).put("reply", reply) else it
        }
        val prefs = getSharedPreferences("sevt_voice_companion", Context.MODE_PRIVATE)
        prefs.edit().putString("activity", org.json.JSONArray(list).toString()).apply()
    }

    private fun updateNotification() {
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val stop = PendingIntent.getService(this, 1, Intent(this, VoiceService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val n = Notification.Builder(this, CHANNEL)
                .setContentTitle("SEVT AI Voice Companion")
                .setContentText(status)
                .setSmallIcon(R.drawable.ic_stat_sevt)
                .setOngoing(true)
                .setContentIntent(open)
                .addAction(Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, android.R.drawable.ic_media_pause), "Stop listening", stop).build())
                .build()
            nm.notify(NOTIFICATION_ID, n)
        } catch (e: Exception) {}
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val ch = NotificationChannel(CHANNEL, "SEVT AI Voice Companion", NotificationManager.IMPORTANCE_LOW)
            ch.description = "Local microphone listening status for the SEVT voice bridge"
            nm.createNotificationChannel(ch)
        }
    }

    private fun startInForeground() {
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val stop = PendingIntent.getService(this, 1, Intent(this, VoiceService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("SEVT AI Voice Companion")
            .setContentText("Starting local recognition")
            .setSmallIcon(R.drawable.ic_stat_sevt)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, android.R.drawable.ic_media_pause), "Stop listening", stop).build())
            .build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        else startForeground(NOTIFICATION_ID, n)
    }

    private fun matchWake(text: String): WakeWordMatcher.MatchResult {
        val name = CompanionPrefs.assistantName(this)
        val prefix = CompanionPrefs.prefix(this)
        val aliases = CompanionPrefs.aliases(this)
        return WakeWordMatcher.match(text, name, prefix, aliases, CompanionPrefs.standaloneNameEnabled(this))
    }

    private fun playWakeFeedback() {
        VoiceCues.play(this, VoiceCues.Cue.WAKE)
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= 31) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? android.os.VibratorManager
                vm?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as? android.os.Vibrator
            }
            if (Build.VERSION.SDK_INT >= 26) {
                vibrator?.vibrate(android.os.VibrationEffect.createOneShot(70, android.os.VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(70)
            }
        } catch (e: Exception) {}
    }
}
