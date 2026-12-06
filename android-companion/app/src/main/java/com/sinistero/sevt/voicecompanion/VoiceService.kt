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
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

class VoiceService : Service() {
    companion object {
        const val ACTION_START = "com.sinistero.sevt.voicecompanion.START"
        const val ACTION_STOP = "com.sinistero.sevt.voicecompanion.STOP"
        const val ACTION_REFRESH = "com.sinistero.sevt.voicecompanion.REFRESH"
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
        @Volatile var recognizerMode: String = ""
        @Volatile var error: String = ""
    }

    private val main = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var listening = false
    private var stopping = false
    private var awakeUntil = 0L
    private var lastFinal = ""
    private var lastFinalAt = 0L
    private var lastSent = ""
    private var lastSentAt = 0L
    private var accessToken: String = ""
    private var refreshToken: String = ""
    private var userId: String = ""
    private var pairCode: String = ""
    private var deviceId: String = ""
    private var scheduler: ScheduledExecutorService? = null
    private var restartAttempts = 0

    override fun onCreate() {
        super.onCreate()
        createChannel()
        deviceId = CompanionPrefs.deviceId(this)
        accessToken = CompanionPrefs.accessToken(this) ?: ""
        refreshToken = CompanionPrefs.refreshToken(this) ?: ""
        userId = CompanionPrefs.userId(this)
        pairCode = CompanionPrefs.pairCode(this)
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> { stopEverything(); return START_NOT_STICKY }
            ACTION_REFRESH -> { refreshConfig(); return START_NOT_STICKY }
            else -> startCompanion()
        }
        return START_NOT_STICKY
    }

    private fun startCompanion() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            error = "Microphone permission denied"; status = "Permission denied"; running = false
            stopSelf(); return
        }
        if (userId.isBlank() || accessToken.isBlank()) {
            error = "Sign in required"; status = "Sign in required"; running = false
            stopSelf(); return
        }
        if (pairCode.isBlank()) {
            error = "Pairing code required"; status = "Pairing required"; running = false
            stopSelf(); return
        }
        startInForeground()
        running = true
        stopping = false
        paired = true
        account = CompanionPrefs.email(this)
        status = "Starting listening service"
        refreshConfig()
        startScheduler()
        startRecognizer()
    }

    private fun startInForeground() {
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val stop = PendingIntent.getService(this, 1, Intent(this, VoiceService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("SEVT AI Voice Companion")
            .setContentText("Listening for the wake phrase")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, android.R.drawable.ic_media_pause), "Stop listening", stop).build())
            .build()
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } else {
            startForeground(NOTIFICATION_ID, n)
        }
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val ch = NotificationChannel(CHANNEL, "SEVT AI Voice Companion", NotificationManager.IMPORTANCE_LOW)
            ch.description = "Microphone listening status for the SEVT voice bridge"
            nm.createNotificationChannel(ch)
        }
    }

    private fun startScheduler() {
        scheduler?.shutdownNow()
        scheduler = Executors.newSingleThreadScheduledExecutor()
        scheduler?.scheduleWithFixedDelay({ sendPresence(true) }, 0, 30, TimeUnit.SECONDS)
        scheduler?.scheduleWithFixedDelay({ refreshConfig() }, 60, 60, TimeUnit.SECONDS)
    }

    private fun refreshConfig() {
        val token = accessToken
        if (token.isBlank() || userId.isBlank()) return
        Thread {
            var result = SupabaseClient.fetchSettings(token, userId)
            if (result.isFailure) {
                if (refreshSession()) result = SupabaseClient.fetchSettings(accessToken, userId)
            }
            result.onSuccess { data ->
                CompanionPrefs.applySettings(this, data)
                val bridge = data.optJSONObject("voiceBridge")
                val serverCode = bridge?.optString("code") ?: ""
                if (serverCode.isNotBlank() && serverCode != pairCode) {
                    error = "Pairing revoked by SEVT"; status = "Pairing revoked"; paired = false
                    main.post { stopEverything() }
                    return@onSuccess
                }
                paired = true
                val name = CompanionPrefs.assistantName(this)
                status = if (listening) "Listening — wake phrase for $name" else "Ready"
                refreshBluetooth()
            }.onFailure { e ->
                error = e.message ?: "Settings unavailable"
                status = "Connection issue — retrying"
            }
        }.start()
    }

    private fun refreshBluetooth() {
        try {
            val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val devices = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
            val names = devices.mapNotNull { it.productName?.toString()?.takeIf { n -> n.isNotBlank() } }.distinct()
            bluetoothInfo = if (names.isEmpty()) "No output route reported" else names.joinToString(", ").take(160)
        } catch (e: Exception) { bluetoothInfo = "Bluetooth status unavailable" }
    }

    private fun startRecognizer() {
        if (!running || stopping) return
        main.post {
            try {
                recognizer?.destroy()
                recognizer = if (Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
                    recognizerMode = "on-device"
                    SpeechRecognizer.createOnDeviceSpeechRecognizer(this)
                } else {
                    recognizerMode = "system"
                    SpeechRecognizer.createSpeechRecognizer(this)
                }
                recognizer?.setRecognitionListener(listener)
                val language = if (CompanionPrefs.assistantName(this).any { it.code in 0x0600..0x06FF }) "ar-AE" else "en-US"
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                    putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                    putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                    putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
                }
                listening = true
                recognizer?.startListening(intent)
                status = "Listening — wake phrase for " + CompanionPrefs.assistantName(this)
                updateNotification()
            } catch (e: Exception) {
                error = e.message ?: "Could not start recognition"
                scheduleRestart()
            }
        }
    }

    private fun stopRecognizer() {
        listening = false
        try { recognizer?.stopListening() } catch (e: Exception) {}
    }

    private fun scheduleRestart() {
        if (!running || stopping) return
        listening = false
        restartAttempts++
        val delay = minOf(4000L, 350L * restartAttempts)
        main.postDelayed({ if (running && !stopping) startRecognizer() }, delay)
    }

    private fun stopEverything() {
        stopping = true
        running = false
        listening = false
        paired = false
        status = "Stopped"
        sendPresence(false)
        try { recognizer?.cancel(); recognizer?.destroy() } catch (e: Exception) {}
        recognizer = null
        scheduler?.shutdownNow(); scheduler = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        try { if (running) sendPresence(false) } catch (e: Exception) {}
        running = false
        try { recognizer?.destroy() } catch (e: Exception) {}
        recognizer = null
        scheduler?.shutdownNow(); scheduler = null
        super.onDestroy()
    }

    private fun sendPresence(isListening: Boolean) {
        val token = accessToken
        if (token.isBlank() || userId.isBlank()) return
        var result = SupabaseClient.sendPresence(token, userId, deviceId, pairCode, isListening)
        if (result.isFailure) { if (refreshSession()) result = SupabaseClient.sendPresence(accessToken, userId, deviceId, pairCode, isListening) }
        if (result.isFailure) { error = result.exceptionOrNull()?.message ?: "Presence failed" }
    }

    private fun refreshSession(): Boolean {
        val rt = refreshToken
        if (rt.isBlank()) return false
        val r = SupabaseClient.refresh(rt)
        return r.map { session ->
            accessToken = session.accessToken
            refreshToken = session.refreshToken.ifBlank { rt }
            if (session.userId.isNotBlank()) userId = session.userId
            CompanionPrefs.setTokens(this, accessToken, refreshToken)
            true
        }.getOrElse { false }
    }

    private fun sendCommand(command: String) {
        val now = System.currentTimeMillis()
        if (command == lastSent && now - lastSentAt < 2500) return
        lastSent = command; lastSentAt = now
        lastCommand = command
        status = "Sending command"
        val commandId = java.util.UUID.randomUUID().toString()
        Thread {
            var result = SupabaseClient.sendVoice(accessToken, userId, command, deviceId, pairCode, commandId)
            if (result.isFailure) { if (refreshSession()) result = SupabaseClient.sendVoice(accessToken, userId, command, deviceId, pairCode, commandId) }
            result.onSuccess {
                status = "Command delivered"
                lastAck = "delivered"
                Thread.sleep(1200)
                val ack = SupabaseClient.latestAck(accessToken, userId, commandId)
                if (ack != null) { lastAck = ack; status = "Command $ack" }
            }.onFailure { e ->
                error = e.message ?: "Delivery failed"
                status = "Command not delivered"
            }
            updateNotification()
        }.start()
        updateNotification()
    }

    private fun updateNotification() {
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val stop = PendingIntent.getService(this, 1, Intent(this, VoiceService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val n = Notification.Builder(this, CHANNEL)
                .setContentTitle("SEVT AI Voice Companion")
                .setContentText(status)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setOngoing(true)
                .setContentIntent(open)
                .addAction(Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, android.R.drawable.ic_media_pause), "Stop listening", stop).build())
                .build()
            nm.notify(NOTIFICATION_ID, n)
        } catch (e: Exception) {}
    }

    private fun normalize(s: String): String =
        s.lowercase(Locale.ROOT).replace(Regex("[^\\p{L}\\p{N} ]+"), " ").replace(Regex("\\s+"), " ").trim()

    private fun wakeMatch(text: String): Pair<String, String>? {
        val t = normalize(text)
        if (t.isBlank()) return null
        val prefs = if (CompanionPrefs.prefix(this) == "any") listOf("hey", "hi", "hello") else listOf(CompanionPrefs.prefix(this))
        val names = (listOf(CompanionPrefs.assistantName(this)) + CompanionPrefs.aliases(this)).filter { it.isNotBlank() }
        for (p in prefs) for (n in names) {
            val phrase = normalize("$p $n")
            if (t == phrase) return Pair("", phrase)
            if (t.startsWith("$phrase ")) return Pair(t.substring(phrase.length).trim(), phrase)
        }
        return null
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: android.os.Bundle?) { status = "Listening — say the wake phrase" }
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() { listening = false }
        override fun onError(errorCode: Int) {
            listening = false
            when (errorCode) {
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> {
                    error = "Microphone permission denied"; status = "Permission denied"; stopEverything()
                }
                SpeechRecognizer.ERROR_CLIENT -> scheduleRestart()
                else -> { error = "Recognition error $errorCode"; scheduleRestart() }
            }
        }
        override fun onResults(results: android.os.Bundle?) {
            listening = false
            restartAttempts = 0
            val list = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: arrayListOf()
            val text = list.firstOrNull()?.trim().orEmpty()
            if (text.isNotEmpty()) handleText(text)
            scheduleRestart()
        }
        override fun onPartialResults(partialResults: android.os.Bundle?) {
            val list = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: return
            val text = list.firstOrNull()?.trim().orEmpty()
            if (text.isNotEmpty()) {
                lastHeard = text
                val w = wakeMatch(text)
                if (w != null) status = "Wake phrase detected"
            }
        }
        override fun onEvent(eventType: Int, params: android.os.Bundle?) {}
    }

    private fun handleText(text: String) {
        lastHeard = text
        val now = System.currentTimeMillis()
        if (text == lastFinal && now - lastFinalAt < 1800) return
        lastFinal = text; lastFinalAt = now
        val w = wakeMatch(text)
        if (w != null) {
            awakeUntil = now + 15000
            if (w.first.isNotBlank()) {
                sendCommand(w.first)
                awakeUntil = 0
            } else {
                status = "Listening for command"
            }
            return
        }
        if (now < awakeUntil) {
            sendCommand(text)
            awakeUntil = 0
        } else {
            status = "Listening — wake phrase for " + CompanionPrefs.assistantName(this)
        }
    }
}
