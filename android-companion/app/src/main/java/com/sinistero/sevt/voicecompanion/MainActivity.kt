package com.sinistero.sevt.voicecompanion

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var email: EditText
    private lateinit var password: EditText
    private lateinit var pairCode: EditText
    private lateinit var status: TextView
    private lateinit var identity: TextView
    private lateinit var details: TextView
    private lateinit var message: TextView
    private lateinit var audioInput: Spinner
    private var testRecognizer: SpeechRecognizer? = null

    private val dark = Color.rgb(7, 9, 12)
    private val panel = Color.rgb(18, 22, 28)
    private val textColor = Color.rgb(242, 244, 247)
    private val muted = Color.rgb(138, 148, 160)
    private val accent = Color.rgb(240, 168, 32)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = dark
        window.navigationBarColor = dark
        buildUi()
        handler.post(object : Runnable {
            override fun run() { updateStatus(); handler.postDelayed(this, 1000) }
        })
        maybeRequestNotificationPermission()
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun buildUi() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(dark)
            setPadding(dp(18), dp(18), dp(18), dp(28))
        }
        val scroll = ScrollView(this).apply { setBackgroundColor(dark) }
        scroll.addView(root)

        root.addView(label("SEVT", 13, accent, true))
        root.addView(label("AI Voice Companion", 26, textColor, true))
        root.addView(label("Mobile Voice Bridge for vehicles whose browser microphone is restricted.", 13, muted, false))

        identity = label("", 14, textColor, true).apply { setPadding(0, dp(12), 0, dp(4)) }
        root.addView(identity)
        status = label("Stopped", 13, muted, false)
        root.addView(status)
        message = label("", 12, textColor, false)
        root.addView(message)

        root.addView(section("Account"))
        email = field("SEVT account email", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
        password = field("Password", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        email.setText(CompanionPrefs.email(this))
        root.addView(email)
        root.addView(password)
        row(
            button("Sign in") { signIn() },
            button("Sign out") { signOut() }
        )

        root.addView(section("Pairing"))
        root.addView(label("Generate a 6-digit code in SEVT → Settings → AI Assistant → Voice Recognition Source, then enter it here.", 12, muted, false))
        pairCode = field("6-digit pairing code", InputType.TYPE_CLASS_NUMBER)
        pairCode.setText(CompanionPrefs.pairCode(this))
        root.addView(pairCode)
        row(
            button("Pair this phone") { pair() },
            button("Refresh settings") { refreshSettings() }
        )

        root.addView(section("Listening"))
        root.addView(label("The service starts only when you press Start. Android shows an ongoing microphone notification.", 12, muted, false))
        row(
            button("Start Listening") { startListening() },
            button("Stop Listening") { stopListening() }
        )
        row(
            button("Test microphone") { testMicrophone() },
            button("Refresh status") { updateStatus() }
        )

        root.addView(section("Audio route"))
        audioInput = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("Phone microphone (baseline)", "Bluetooth vehicle microphone (if exposed)"))
            setSelection(if (CompanionPrefs.audioInput(this@MainActivity) == "bluetooth") 1 else 0)
            setBackgroundColor(panel)
        }
        root.addView(audioInput)
        root.addView(label("Phone microphone is the dependable pathway. Android did not expose a verified Bluetooth microphone route; selecting Bluetooth does not bypass that platform limit.", 11, muted, false))

        root.addView(section("Diagnostics"))
        details = label("", 11, muted, false).apply {
            typeface = android.graphics.Typeface.MONOSPACE
            setTextIsSelectable(true)
        }
        root.addView(details)

        setContentView(scroll)
    }

    private fun label(t: String, size: Int, color: Int, bold: Boolean): TextView = TextView(this).apply {
        text = t; textSize = size.toFloat(); setTextColor(color)
        if (bold) typeface = android.graphics.Typeface.DEFAULT_BOLD
        setPadding(0, dp(4), 0, dp(2))
    }

    private fun section(t: String): TextView = label(t, 16, accent, true).apply { setPadding(0, dp(18), 0, dp(4)) }

    private fun field(hint: String, inputType: Int): EditText = EditText(this).apply {
        this.hint = hint; this.inputType = inputType; setSingleLine(true)
        setTextColor(textColor); setHintTextColor(muted); setBackgroundColor(panel)
        setPadding(dp(10), dp(8), dp(10), dp(8))
    }

    private fun button(t: String, action: () -> Unit): Button = Button(this).apply {
        text = t; textSize = 12f; setTextColor(dark); setBackgroundColor(accent)
        setOnClickListener { action() }
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { setMargins(dp(3), dp(4), dp(3), dp(4)) }
    }

    private fun row(vararg buttons: Button) {
        val r = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        buttons.forEach { r.addView(it) }
        (status.parent as? LinearLayout)?.addView(r)
    }

    private fun treeRoot(): LinearLayout? = ((status.parent as? LinearLayout)?.parent as? LinearLayout)

    private fun addToRoot(v: View) { treeRoot()?.addView(v) }

    private fun addSectionRoot(v: View) { treeRoot()?.addView(v) }

    // The helpers above keep the layout deterministic; rows/sections are added
    // to the same content LinearLayout that owns the status view.
    private fun addRow(vararg buttons: Button) {
        val r = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        buttons.forEach { r.addView(it) }
        treeRoot()?.addView(r)
    }

    private fun updateStatus() {
        val name = CompanionPrefs.assistantName(this)
        val phrases = CompanionPrefs.wakePhrases(this)
        identity.text = "Assistant: $name  ·  Wake phrase: ${phrases.firstOrNull() ?: "Hey, $name!"}"
        status.text = "Service: ${VoiceService.status}" + if (VoiceService.error.isNotBlank()) "\nError: ${VoiceService.error}" else ""
        val ack = if (VoiceService.lastAck.isBlank()) "none" else VoiceService.lastAck
        details.text = buildString {
            appendLine("SEVT account: ${CompanionPrefs.email(this@MainActivity).ifBlank { "not signed in" }}")
            appendLine("Device ID: ${CompanionPrefs.deviceId(this@MainActivity).take(16)}…")
            appendLine("Pairing: ${if (CompanionPrefs.pairCode(this@MainActivity).isNotBlank()) "configured" else "not configured"}")
            appendLine("Service running: ${VoiceService.running} · paired: ${VoiceService.paired}")
            appendLine("Recognizer: ${VoiceService.recognizerMode.ifBlank { "not started" }}")
            appendLine("Last heard: ${VoiceService.lastHeard.ifBlank { "—" }}")
            appendLine("Last command: ${VoiceService.lastCommand.ifBlank { "—" }}")
            appendLine("Last acknowledgement: $ack")
            appendLine("Bluetooth: ${VoiceService.bluetoothInfo.ifBlank { "not queried" }}")
            appendLine("Audio input: phone microphone baseline")
            appendLine("Version ${Config.APP_VERSION} (${Config.APP_BUILD}) · Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})")
        }
    }

    private fun signIn() {
        val mail = email.text.toString().trim()
        val pass = password.text.toString()
        if (mail.isBlank() || pass.isBlank()) { toast("Enter the SEVT account email and password."); return }
        message.text = "Signing in…"
        Thread {
            SupabaseClient.signIn(mail, pass).onSuccess { s ->
                CompanionPrefs.setTokens(this, s.accessToken, s.refreshToken)
                CompanionPrefs.setAccount(this, s.userId, s.email.ifBlank { mail })
                SupabaseClient.fetchSettings(s.accessToken, s.userId).onSuccess { CompanionPrefs.applySettings(this, it) }
                runOnUiThread { password.setText(""); updateStatus(); toast("Signed in. Enter the pairing code.") }
            }.onFailure { e ->
                runOnUiThread { message.text = "Sign in failed: ${e.message}"; toast("Sign in failed") }
            }
        }.start()
    }

    private fun signOut() {
        stopListening()
        CompanionPrefs.clearAccount(this)
        password.setText("")
        pairCode.setText("")
        updateStatus()
        toast("Signed out; companion access cleared.")
    }

    private fun pair() {
        val code = pairCode.text.toString().trim()
        if (!Regex("^[0-9]{6}$").matches(code)) { toast("Enter the 6-digit code from SEVT."); return }
        val token = CompanionPrefs.accessToken(this)
        val uid = CompanionPrefs.userId(this)
        if (token.isNullOrBlank() || uid.isBlank()) { toast("Sign in first."); return }
        message.text = "Checking pairing code…"
        Thread {
            SupabaseClient.fetchSettings(token, uid).onSuccess { data ->
                CompanionPrefs.applySettings(this, data)
                val server = data.optJSONObject("voiceBridge")?.optString("code") ?: ""
                if (server.isNotBlank() && server == code) {
                    CompanionPrefs.setPairCode(this, code)
                    runOnUiThread { updateStatus(); toast("Phone paired to this SEVT account.") }
                } else {
                    runOnUiThread { message.text = "Pairing rejected: code does not match SEVT."; toast("Pairing code rejected") }
                }
            }.onFailure { e ->
                runOnUiThread { message.text = "Pairing check failed: ${e.message}" }
            }
        }.start()
    }

    private fun refreshSettings() {
        val token = CompanionPrefs.accessToken(this)
        val uid = CompanionPrefs.userId(this)
        if (token.isNullOrBlank() || uid.isBlank()) { toast("Sign in first."); return }
        message.text = "Refreshing account settings…"
        Thread {
            SupabaseClient.fetchSettings(token, uid).onSuccess { data ->
                CompanionPrefs.applySettings(this, data)
                runOnUiThread { updateStatus(); toast("Settings refreshed") }
            }.onFailure { e -> runOnUiThread { message.text = "Refresh failed: ${e.message}" } }
        }.start()
    }

    private fun ensureMic(): Boolean {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11)
            return false
        }
        return true
    }

    private fun startListening() {
        if (!ensureMic()) return
        if (CompanionPrefs.userId(this).isBlank() || CompanionPrefs.accessToken(this).isNullOrBlank()) { toast("Sign in first."); return }
        if (CompanionPrefs.pairCode(this).isBlank()) { toast("Pair this phone first."); return }
        CompanionPrefs.setAudioInput(this, if (audioInput.selectedItemPosition == 1) "bluetooth" else "phone")
        val i = Intent(this, VoiceService::class.java).setAction(VoiceService.ACTION_START)
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i) else startService(i)
        updateStatus()
    }

    private fun stopListening() {
        try { startService(Intent(this, VoiceService::class.java).setAction(VoiceService.ACTION_STOP)) } catch (e: Exception) {}
        updateStatus()
    }

    private fun maybeRequestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 12)
        }
    }

    private fun testMicrophone() {
        if (!ensureMic()) return
        try {
            testRecognizer?.destroy()
            testRecognizer = SpeechRecognizer.createSpeechRecognizer(this)
            testRecognizer?.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) { message.text = "Listening for a test phrase…" }
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onError(error: Int) {
                    message.text = "Test recognition error $error"; testRecognizer?.destroy(); testRecognizer = null
                }
                override fun onResults(results: Bundle?) {
                    val t = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""
                    message.text = "Test heard: $t"; testRecognizer?.destroy(); testRecognizer = null
                }
                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            }
            testRecognizer?.startListening(intent)
        } catch (e: Exception) { message.text = "Test microphone failed: ${e.message}" }
    }

    private fun toast(t: String) {
        runOnUiThread { android.widget.Toast.makeText(this, t, android.widget.Toast.LENGTH_SHORT).show() }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 11) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) toast("Microphone granted")
            else message.text = "Microphone permission denied"
        }
    }
}
