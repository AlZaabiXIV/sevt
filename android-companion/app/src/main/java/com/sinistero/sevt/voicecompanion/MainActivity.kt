package com.sinistero.sevt.voicecompanion

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognizerIntent
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {
    private val handler = Handler(Looper.getMainLooper())
    private val dark = Color.rgb(7, 9, 12)
    private val panel = Color.rgb(17, 22, 29)
    private val panel2 = Color.rgb(26, 33, 42)
    private val line = Color.rgb(45, 55, 66)
    private val textColor = Color.rgb(242, 244, 247)
    private val muted = Color.rgb(143, 153, 165)
    private val gold = Color.rgb(240, 168, 32)
    private val green = Color.rgb(67, 176, 107)
    private val red = Color.rgb(220, 90, 80)
    private val blue = Color.rgb(46, 168, 255)

    private lateinit var content: FrameLayout
    private lateinit var root: LinearLayout
    private lateinit var tabHome: TextView
    private lateinit var tabDevices: TextView
    private lateinit var tabActivity: TextView
    private lateinit var tabSettings: TextView
    private lateinit var headerUser: TextView
    private lateinit var headerPair: TextView
    private lateinit var headerListen: TextView

    private var tab = "home"
    private var authBusy = false
    private var pairBusy = false
    private var updateBusy = false
    private var updateText = "Not checked"
    private var accountEmail: EditText? = null
    private var accountPass: EditText? = null
    private var authButton: Button? = null
    private var pairInput: EditText? = null
    private var pairButton: Button? = null
    private var micButton: MicButton? = null
    private var wave: WaveView? = null
    private var homeStatus: TextView? = null
    private var modelStatus: TextView? = null
    private var wizardStep = 0
    private var wizardOverlay: View? = null
    private var terminalOverlay: View? = null
    private var terminalLog: TextView? = null
    private var terminalAutoScroll = true
    private var terminalPaused = false
    private var terminalFilterCat = "ALL"
    private var terminalFilterSev = "ALL"
    private var terminalSearch = ""
    private var terminalPauseBtn: android.widget.Button? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        buildShell()
        renderTab()
        handler.post(object : Runnable {
            override fun run() { tick(); handler.postDelayed(this, 700) }
        })
        maybeRequestNotificationPermission()
        if (!CompanionPrefs.setupDone(this)) handler.postDelayed({ showWizard() }, 500)
        if (!ModelManager.isInstalled(this)) {
            DiagLog.add("MODEL", "Recognition model not installed", "WARN")
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun rounded(color: Int, radius: Float = 18f, stroke: Int? = null): GradientDrawable =
        GradientDrawable().apply {
            setColor(color); cornerRadius = radius * resources.displayMetrics.density
            if (stroke != null) setStroke(dp(1), stroke)
        }

    private fun buildShell() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(dark)
            fitsSystemWindows = true
            setPadding(0, dp(20), 0, 0)
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(8), dp(16), dp(10))
        }
        val logo = ImageView(this).apply { setImageResource(R.drawable.sevt_icon) }
        header.addView(logo, LinearLayout.LayoutParams(dp(44), dp(44)).apply { rightMargin = dp(12) })
        val titles = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        titles.addView(label("SEVT", 12, gold, true))
        titles.addView(label("AI Voice Companion", 18, textColor, true))
        titles.addView(label("Mobile Voice Bridge", 11, muted, false))
        header.addView(titles, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        val chips = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.END }
        headerUser = chip("Signed out"); headerPair = chip("Unpaired"); headerListen = chip("Stopped")
        chips.addView(headerUser); chips.addView(headerPair); chips.addView(headerListen)
        header.addView(chips)
        root.addView(header)
        root.addView(View(this).apply { setBackgroundColor(line); layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)) })

        content = FrameLayout(this)
        root.addView(content, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        val nav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(Color.rgb(11, 15, 20))
            setPadding(dp(6), dp(7), dp(6), dp(9))
        }
        tabHome = navButton("Home") { switchTab("home") }
        tabDevices = navButton("Devices") { switchTab("devices") }
        tabActivity = navButton("Activity") { switchTab("activity") }
        tabSettings = navButton("Settings") { switchTab("settings") }
        nav.addView(tabHome, navLp()); nav.addView(tabDevices, navLp()); nav.addView(tabActivity, navLp()); nav.addView(tabSettings, navLp())
        root.addView(nav)
        setContentView(root)
    }

    private fun navLp() = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    private fun navButton(t: String, action: () -> Unit): TextView = label(t, 13, muted, true).apply {
        gravity = Gravity.CENTER; setPadding(0, dp(12), 0, dp(12)); setOnClickListener { action() }
    }
    private fun chip(t: String): TextView = label(t, 10, muted, true).apply {
        setPadding(dp(8), dp(3), dp(8), dp(3)); background = rounded(panel2, 9f, line)
        maxWidth = dp(170); maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END
    }
    private fun label(t: String, size: Int, color: Int, bold: Boolean): TextView = TextView(this).apply {
        text = t; textSize = size.toFloat(); setTextColor(color)
        if (bold) typeface = android.graphics.Typeface.DEFAULT_BOLD
        setPadding(0, dp(2), 0, dp(2))
    }
    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16), dp(14), dp(16), dp(16))
        background = rounded(panel, 18f, line)
        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lp.bottomMargin = dp(12); layoutParams = lp
    }
    private fun cardTitle(t: String): TextView = label(t, 12, gold, true).apply { setPadding(0, 0, 0, dp(6)) }
    private fun body(t: String): TextView = label(t, 12, muted, false)
    private fun field(hint: String, type: Int): EditText = EditText(this).apply {
        this.hint = hint; inputType = type; setSingleLine(true)
        setTextColor(textColor); setHintTextColor(muted); setBackground(rounded(panel2, 12f, line))
        setPadding(dp(12), dp(10), dp(12), dp(10))
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8) }
    }
    private fun button(t: String, action: () -> Unit): Button = Button(this).apply {
        text = t; textSize = 12f; setTextColor(dark); setBackground(rounded(gold, 12f))
        setOnClickListener { action() }
    }
    private fun ghostButton(t: String, action: () -> Unit): Button = Button(this).apply {
        text = t; textSize = 12f; setTextColor(textColor); setBackground(rounded(panel2, 12f, line))
        setOnClickListener { action() }
    }
    private fun row(vararg v: View) = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
        v.forEach { addView(it, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { setMargins(dp(3), dp(3), dp(3), dp(3)) }) }
    }
    private fun textRow(t: String): TextView = label(t, 12, textColor, false).apply { setPadding(0, dp(4), 0, dp(4)) }

    private fun scroll(contentView: View): ScrollView = ScrollView(this).apply {
        setBackgroundColor(dark); isFillViewport = true
        addView(contentView)
    }
    private fun column(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; setPadding(dp(14), dp(14), dp(14), dp(24))
    }

    private fun switchTab(t: String) {
        tab = t; renderTab()
        DiagLog.add("SYSTEM", "Tab changed to $t")
    }

    private fun renderTab() {
        val old = terminalLog
        terminalLog = null
        content.removeAllViews()
        when (tab) {
            "devices" -> content.addView(renderDevices())
            "activity" -> content.addView(renderActivity())
            "settings" -> content.addView(renderSettings())
            else -> content.addView(renderHome())
        }
        markTabs()
    }

    private fun markTabs() {
        listOf(tabHome to "home", tabDevices to "devices", tabActivity to "activity", tabSettings to "settings").forEach { (v, id) ->
            v.setTextColor(if (tab == id) gold else muted)
            v.background = if (tab == id) rounded(panel2, 12f, line) else null
        }
    }

    private fun renderHome(): View {
        val c = column()
        c.addView(label("Welcome back", 22, textColor, true))
        val signed = CompanionPrefs.userId(this).isNotBlank()
        c.addView(body(if (signed) "Signed in as " + CompanionPrefs.email(this).substringBefore("@") else "Sign in to connect your vehicle."))

        val vehicle = card()
        vehicle.addView(cardTitle("CONNECTED VEHICLE"))
        vehicle.addView(label(CompanionPrefs.targetName(this).ifBlank { "No target paired" }, 18, textColor, true))
        vehicle.addView(body(if (CompanionPrefs.pairCode(this).isNotBlank()) "Paired · " + CompanionPrefs.targetName(this) else "Pair your Tesla browser session in Devices."))
        vehicle.addView(textRow("Bridge: " + if (VoiceService.running) "active" else "stopped") )
        vehicle.addView(textRow("Assistant: " + CompanionPrefs.assistantName(this) + " · Wake: " + (CompanionPrefs.wakePhrases(this).firstOrNull() ?: "—")))
        c.addView(vehicle)

        if (!signed) c.addView(buildAuthCard())

        val micCard = card()
        micCard.addView(cardTitle("AI VOICE"))
        val mic = MicButton(this)
        mic.contentDescription = "Microphone: tap for continuous listening, hold for Push-to-Talk"
        mic.hapticsEnabled = CompanionPrefs.hapticsEnabled(this)
        mic.visualState = VoiceService.visualState
        micButton = mic
        val lp = LinearLayout.LayoutParams(dp(210), dp(210)).apply { gravity = Gravity.CENTER_HORIZONTAL; topMargin = dp(4) }
        micCard.addView(mic, lp)
        val wave = WaveView(this); wave.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)).apply { topMargin = dp(10) }
        this.wave = wave
        micCard.addView(wave)
        val st = label("Ready", 12, muted, true).apply { gravity = Gravity.CENTER_HORIZONTAL; setPadding(0, dp(8), 0, dp(4)) }
        homeStatus = st
        micCard.addView(st)
        micCard.addView(body("Tap to start or stop continuous listening. Hold one second for Push-to-Talk; release to send."))
        mic.onTap = {
            if (prerequisitesOk()) {
                if (VoiceService.running && VoiceService.continuous) {
                    stopServiceAction(); st.text = "Stopping microphone…"
                } else {
                    startServiceAction(VoiceService.ACTION_START); st.text = "Starting continuous listening…"
                }
            }
        }
        mic.onHoldStart = {
            if (prerequisitesOk()) {
                startServiceAction(VoiceService.ACTION_PTT_START); st.text = "Push-to-Talk active — release to send"
            }
        }
        mic.onHoldEnd = { cancelled ->
            if (!cancelled) startServiceAction(VoiceService.ACTION_PTT_STOP) else stopServiceAction()
            st.text = if (cancelled) "Push-to-Talk cancelled" else "Sending Push-to-Talk…"
        }
        c.addView(micCard)

        val quick = card()
        quick.addView(cardTitle("QUICK ACCESS"))
        quick.addView(row(ghostButton("Devices") { switchTab("devices") }, ghostButton("Activity") { switchTab("activity") }))
        quick.addView(row(ghostButton("Voice Setup") { switchTab("settings") }, ghostButton("Preferences") { switchTab("settings") }))
        c.addView(quick)
        return scroll(c)
    }

    private fun buildAuthCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("MY ACCOUNT"))
        if (CompanionPrefs.userId(this).isNotBlank()) {
            card.addView(label("Signed in", 16, green, true))
            val lockedId = field("Account", InputType.TYPE_CLASS_TEXT).apply {
                setText(CompanionPrefs.email(this@MainActivity))
                isEnabled = false; alpha = 0.72f
            }
            card.addView(lockedId)
            card.addView(body("Account fields are locked while signed in. Sign out to switch accounts."))
            card.addView(button("Sign Out") { signOut() })
            return card
        }
        val e = field("Email or username", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
        val p = field("Password", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        e.setText(CompanionPrefs.email(this)); accountEmail = e; accountPass = p
        card.addView(e); card.addView(p)
        val b = button(if (authBusy) "Signing in…" else "Sign In") { signIn() }
        b.isEnabled = !authBusy; authButton = b
        card.addView(b)
        card.addView(body("Use your registered SEVT email or unique username and the same account password."))
        return card
    }

    private fun signIn() {
        if (authBusy) return
        val id = accountEmail?.text?.toString()?.trim().orEmpty()
        val pw = accountPass?.text?.toString().orEmpty()
        if (id.isBlank() || pw.isBlank()) { toast("Enter your account identifier and password."); return }
        authBusy = true; authButton?.text = "Signing in…"; authButton?.isEnabled = false
        accountEmail?.isEnabled = false; accountPass?.isEnabled = false
        DiagLog.add("AUTH", "Authentication request started")
        Thread {
            val emailRes = if (id.contains("@")) Result.success(id) else SupabaseClient.emailForUsername(id)
            emailRes.onSuccess { mail ->
                SupabaseClient.signIn(mail, pw).onSuccess { s ->
                    CompanionPrefs.setTokens(this, s.accessToken, s.refreshToken)
                    CompanionPrefs.setAccount(this, s.userId, s.email.ifBlank { mail })
                    SupabaseClient.fetchSettings(s.accessToken, s.userId).onSuccess { CompanionPrefs.applySettings(this, it) }
                    DiagLog.add("AUTH", "Authentication successful")
                    runOnUiThread {
                        authBusy = false; accountPass = null
                        if (wizardOverlay != null) renderWizard() else renderTab(); toast("Signed in")
                    }
                }.onFailure { failAuth() }
            }.onFailure { failAuth() }
        }.start()
    }

    private fun failAuth() {
        DiagLog.add("AUTH", "Authentication failed", "ERROR")
        runOnUiThread {
            authBusy = false
            accountEmail?.isEnabled = true; accountPass?.isEnabled = true
            authButton?.text = "Sign In"; authButton?.isEnabled = true
            if (wizardOverlay != null) renderWizard()
            toast("Invalid account or password, or the service is unavailable.")
        }
    }

    private fun signOut() {
        stopServiceAction()
        CompanionPrefs.clearAccount(this)
        DiagLog.add("AUTH", "Signed out; session and pairing cleared")
        renderTab(); toast("Signed out")
    }

    private fun prerequisitesOk(): Boolean {
        if (CompanionPrefs.userId(this).isBlank()) { toast("Sign in first."); switchTab("settings"); return false }
        if (CompanionPrefs.pairCode(this).isBlank()) { toast("Pair your vehicle first."); switchTab("devices"); return false }
        if (!ModelManager.isInstalled(this)) { toast("Install the local recognition model first."); switchTab("settings"); return false }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11); return false
        }
        return true
    }

    private fun startServiceAction(action: String) {
        val i = Intent(this, VoiceService::class.java).setAction(action)
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i) else startService(i)
    }
    private fun stopServiceAction() {
        try { startService(Intent(this, VoiceService::class.java).setAction(VoiceService.ACTION_STOP)) } catch (e: Exception) {}
    }

    private fun renderDevices(): View {
        val c = column()
        c.addView(label("Devices", 22, textColor, true))
        c.addView(body("Pair the specific browser session that should execute your voice commands."))
        c.addView(buildPairCard())
        val status = card()
        status.addView(cardTitle("CONNECTION"))
        status.addView(textRow("Paired target: " + CompanionPrefs.targetName(this).ifBlank { "None" }))
        status.addView(textRow("Pairing: " + if (CompanionPrefs.pairCode(this).isNotBlank()) "configured" else "not configured"))
        status.addView(textRow("Service: " + VoiceService.status))
        status.addView(textRow("Listening: " + if (VoiceService.listening) "active" else "stopped"))
        status.addView(textRow("Recognition: " + VoiceService.engineMode.ifBlank { "not started" }))
        status.addView(textRow("Audio input: phone microphone baseline"))
        status.addView(textRow("Audio output: " + VoiceService.bluetoothInfo.ifBlank { "not queried" }))
        c.addView(status)
        val input = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, listOf("Phone microphone (baseline)", "Bluetooth vehicle microphone (if exposed)"))
            setSelection(if (CompanionPrefs.audioInput(this@MainActivity) == "bluetooth") 1 else 0)
            setBackgroundColor(panel2)
        }
        input.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: View?, pos: Int, id: Long) {
                CompanionPrefs.setAudioInput(this@MainActivity, if (pos == 1) "bluetooth" else "phone")
                if (pos == 1) toast("Bluetooth microphone was not exposed by Android; phone microphone remains the active baseline.")
            }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        c.addView(input)
        c.addView(ghostButton("Refresh status") { renderTab() })
        return scroll(c)
    }

    private fun buildPairCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("PAIRING"))
        if (CompanionPrefs.pairCode(this).isNotBlank()) {
            card.addView(label("Paired", 16, green, true))
            card.addView(body(CompanionPrefs.targetName(this)))
            card.addView(button("Unpair") { unpair() })
            return card
        }
        val code = field("6-digit pairing code", InputType.TYPE_CLASS_NUMBER)
        code.setText(CompanionPrefs.pairCode(this)); pairInput = code
        card.addView(body("Generate a code in SEVT → Settings → AI Assistant → Voice Recognition Source."))
        card.addView(code)
        val b = button(if (pairBusy) "Pairing…" else "Pair This Phone") { pair() }
        b.isEnabled = !pairBusy; pairButton = b
        card.addView(b)
        return card
    }

    private fun pair() {
        if (pairBusy) return
        val code = pairInput?.text?.toString()?.trim().orEmpty()
        if (!Regex("^[0-9]{6}$").matches(code)) { toast("Enter the 6-digit code from SEVT."); return }
        val token = CompanionPrefs.accessToken(this); val uid = CompanionPrefs.userId(this)
        if (token.isNullOrBlank() || uid.isBlank()) { toast("Sign in first."); return }
        pairBusy = true; pairButton?.text = "Pairing…"; pairButton?.isEnabled = false
        DiagLog.add("PAIR", "Validating pairing request")
        Thread {
            SupabaseClient.fetchSettings(token, uid).onSuccess { data ->
                CompanionPrefs.applySettings(this, data)
                val bridge = data.optJSONObject("voiceBridge")
                val server = bridge?.optString("code") ?: ""
                val targetId = bridge?.optString("targetId") ?: ""
                val targetName = bridge?.optString("targetName") ?: "SEVT session"
                val expires = bridge?.optLong("expiresAt", 0) ?: 0
                if (server.isBlank() || server != code) {
                    DiagLog.add("PAIR", "Pairing code rejected", "ERROR")
                    runOnUiThread { pairBusy = false; pairButton?.text = "Pair This Phone"; pairButton?.isEnabled = true; toast("Pairing code rejected.") }
                } else if (expires > 0 && System.currentTimeMillis() > expires) {
                    DiagLog.add("PAIR", "Pairing code expired", "ERROR")
                    runOnUiThread { pairBusy = false; pairButton?.text = "Pair This Phone"; pairButton?.isEnabled = true; toast("Pairing code expired. Generate a new code.") }
                } else if (targetId.isBlank()) {
                    runOnUiThread { pairBusy = false; toast("This SEVT session did not provide a target identity.") }
                } else {
                    CompanionPrefs.setPairCode(this, code)
                    CompanionPrefs.setTarget(this, targetId, targetName)
                    DiagLog.add("PAIR", "Target authorization confirmed: $targetName")
                    runOnUiThread { pairBusy = false; pairInput = null; if (wizardOverlay != null) renderWizard() else renderTab(); toast("Paired to $targetName") }
                }
            }.onFailure { e ->
                DiagLog.add("PAIR", "Pairing check failed: ${e.message}", "ERROR")
                runOnUiThread { pairBusy = false; pairButton?.text = "Pair This Phone"; pairButton?.isEnabled = true; toast("Pairing check failed.") }
            }
        }.start()
    }

    private fun unpair() {
        stopServiceAction()
        CompanionPrefs.setPairCode(this, "")
        CompanionPrefs.setTarget(this, "", "")
        DiagLog.add("PAIR", "Unpaired; target access revoked")
        renderTab(); toast("Unpaired")
    }

    private fun renderActivity(): View {
        val c = column()
        c.addView(label("Activity", 22, textColor, true))
        c.addView(body("Recognized commands and their real bridge acknowledgements."))
        val entries = CompanionPrefs.activity(this)
        if (entries.isEmpty()) {
            c.addView(body("No command activity yet."))
        } else {
            val fmt = SimpleDateFormat("dd MMM HH:mm", Locale.getDefault())
            entries.forEach { e ->
                val card = card()
                card.addView(label(e.optString("command", "—"), 15, textColor, true))
                card.addView(body(fmt.format(Date(e.optLong("at", System.currentTimeMillis()))) + " · " + e.optString("source", "—") + " · " + e.optString("target", "—")))
                val st = e.optString("status", "—")
                card.addView(label(st, 12, when (st.lowercase(Locale.US)) {
                    "executed" -> green; "failed", "rejected", "expired" -> red; "delivered" -> blue; else -> muted
                }, true))
                c.addView(card)
            }
        }
        c.addView(ghostButton("Clear history") { CompanionPrefs.clearActivity(this); renderTab() })
        return scroll(c)
    }

    private fun renderSettings(): View {
        val c = column()
        c.addView(label("Settings", 22, textColor, true))
        c.addView(buildAuthCard())

        val pairShortcut = card()
        pairShortcut.addView(cardTitle("PAIRING & DEVICES"))
        pairShortcut.addView(body(if (CompanionPrefs.pairCode(this).isNotBlank()) "Paired to " + CompanionPrefs.targetName(this) else "Not paired"))
        pairShortcut.addView(ghostButton("Manage pairing") { switchTab("devices") })
        c.addView(pairShortcut)

        val voice = card()
        voice.addView(cardTitle("VOICE RECOGNITION"))
        voice.addView(textRow("Assistant: " + CompanionPrefs.assistantName(this)))
        voice.addView(textRow("Wake phrases: " + CompanionPrefs.wakePhrases(this).joinToString(" · ").ifBlank { "—" }))
        val prefixOpts = listOf("any" to "Hey, Hi or Hello", "hey" to "Hey only", "hi" to "Hi only", "hello" to "Hello only")
        val prefixSpinner = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, prefixOpts.map { it.second })
            val idx = prefixOpts.indexOfFirst { it.first == CompanionPrefs.prefix(this@MainActivity) }.coerceAtLeast(0)
            setSelection(idx)
            setBackgroundColor(panel2)
        }
        prefixSpinner.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: View?, pos: Int, id: Long) {
                val chosen = prefixOpts[pos].first
                if (chosen != CompanionPrefs.prefix(this@MainActivity)) {
                    CompanionPrefs.setPrefix(this@MainActivity, chosen)
                    DiagLog.add("WAKE", "Greeting prefix set to ${prefixOpts[pos].second}")
                    renderTab()
                }
            }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        voice.addView(body("Greeting prefix"))
        voice.addView(prefixSpinner)
        voice.addView(textRow("Engine: Vosk local (silent)"))
        voice.addView(ghostButton(if (CompanionPrefs.hapticsEnabled(this)) "Haptic feedback: On" else "Haptic feedback: Off") {
            CompanionPrefs.setHapticsEnabled(this, !CompanionPrefs.hapticsEnabled(this))
            renderTab()
        })
        voice.addView(body("Activation sounds are disabled; standby recognition is silent."))
        c.addView(voice)

        c.addView(buildModelCard())

        val audio = card()
        audio.addView(cardTitle("AUDIO ROUTING"))
        audio.addView(textRow("Input: phone microphone baseline"))
        audio.addView(textRow("Output: " + VoiceService.bluetoothInfo.ifBlank { "not queried" }))
        audio.addView(body("Bluetooth vehicle-microphone capture is not claimed. Media output/Spotify coexistence remains a physical test."))
        c.addView(audio)

        val tools = card()
        tools.addView(cardTitle("DIAGNOSTICS & UPDATES"))
        tools.addView(row(ghostButton("Mic test") { testMicrophone() }, ghostButton("Live terminal") { showTerminal() }))
        tools.addView(row(ghostButton("Verify model") {
            val (ok, msg) = ModelManager.verifyInstalled(this)
            DiagLog.add("MODEL", "Integrity check: $msg", if (ok) "INFO" else "WARN")
            toast(msg)
        }, ghostButton("Test connection") { testConnection() }))
        tools.addView(row(ghostButton("Check updates") { checkUpdates() }, ghostButton("About") { showAbout() }))
        tools.addView(label(updateText, 11, muted, false))
        c.addView(tools)

        val privacy = card()
        privacy.addView(cardTitle("PRIVACY"))
        privacy.addView(ghostButton(if (CompanionPrefs.logTranscripts(this)) "Terminal transcripts: Included" else "Terminal transcripts: Redacted (default)") {
            CompanionPrefs.setLogTranscripts(this, !CompanionPrefs.logTranscripts(this))
            renderTab()
        })
        privacy.addView(body("Local Vosk recognition; no ambient audio upload. Only recognized commands and bridge metadata are transmitted. Transcripts are hidden from the terminal by default; activity history is local and clearable."))
        c.addView(privacy)
        return scroll(c)
    }

    private fun buildModelCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("RECOGNITION MODEL"))
        ModelManager.refreshInstalledBytes(this)
        modelStatus = body("")
        card.addView(modelStatus)
        card.addView(row(
            ghostButton(if (ModelManager.isInstalled(this)) "Repair model" else "Install model") { installModel(ModelManager.isInstalled(this)) },
            ghostButton("Test engine") { testEngine() }
        ))
        card.addView(ghostButton("Remove model") { ModelManager.remove(this); DiagLog.add("MODEL", "Model removed", "WARN"); renderTab() })
        card.addView(body("Reuses the Apache-2.0 vosk-model-small-en-us-0.15 archive hosted by SEVT. Approx. 41.2 MB download; local after installation."))
        updateModelStatus()
        return card
    }

    private fun installModel(force: Boolean = false) {
        DiagLog.add("MODEL", if (force) "Model repair requested" else "Model installation requested")
        ModelManager.ensure(this, force) { ok, err ->
            DiagLog.add("MODEL", if (ok) "Model installed and verified" else "Model installation failed: $err", if (ok) "INFO" else "ERROR")
            runOnUiThread { updateModelStatus(); if (wizardOverlay != null) renderWizard(); if (ok) toast("Model installed") else toast(err.ifBlank { "Model installation failed" }) }
        }
        updateModelStatus()
    }

    private fun testConnection() {
        val token = CompanionPrefs.accessToken(this); val uid = CompanionPrefs.userId(this)
        if (token.isNullOrBlank() || uid.isBlank()) { toast("Sign in first."); return }
        DiagLog.add("SYNC", "Connection test started")
        Thread {
            SupabaseClient.fetchSettings(token, uid).onSuccess { data ->
                CompanionPrefs.applySettings(this, data)
                val b = data.optJSONObject("voiceBridge")
                val pairedOk = b != null && b.optString("code") == CompanionPrefs.pairCode(this) && CompanionPrefs.pairCode(this).isNotBlank()
                val msg = if (pairedOk) "Connected · paired to ${CompanionPrefs.targetName(this)}" else "Connected · not paired to active target"
                DiagLog.add("SYNC", msg)
                runOnUiThread { toast(msg); renderTab() }
            }.onFailure { e ->
                DiagLog.add("SYNC", "Connection test failed: ${e.message}", "ERROR")
                runOnUiThread { toast("Connection failed") }
            }
        }.start()
    }

    private fun updateModelStatus() {
        val txt = when (ModelManager.state) {
            "downloading" -> "Downloading ${ModelManager.progress}% (approx. 41.2 MB)"
            "verifying" -> "Verifying SHA-256…"
            "extracting" -> "Extracting model…"
            "ready" -> "Installed · " + String.format(Locale.US, "%.1f MB", ModelManager.installedBytes / 1048576.0) + " · " + ModelManager.installedVersion(this)
            "error" -> "Error: " + ModelManager.error
            else -> if (ModelManager.isInstalled(this)) "Installed" else "Not installed"
        }
        modelStatus?.text = txt
    }

    private fun checkUpdates() {
        if (updateBusy) return
        updateBusy = true; updateText = "Checking updates…"; renderTab()
        Thread {
            try {
                val c = URL("https://alzaabixiv.github.io/sevt/downloads/android-release.json").openConnection() as HttpURLConnection
                c.connectTimeout = 8000; c.readTimeout = 8000
                val body = c.inputStream.bufferedReader().readText()
                val o = JSONObject(body)
                val latestCode = o.optInt("versionCode", 1)
                val latestName = o.optString("versionName", "1.0.0")
                val url = o.optString("apkUrl", "")
                updateText = if (latestCode > Config.APP_BUILD.toInt()) "Update available: $latestName" else "Up to date · $latestName"
                DiagLog.add("UPDATE", updateText)
                if (latestCode > Config.APP_BUILD.toInt() && url.isNotBlank()) {
                    runOnUiThread { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                }
            } catch (e: Exception) {
                updateText = "Update check unavailable"
                DiagLog.add("UPDATE", "Update check failed: ${e.message}", "WARN")
            }
            updateBusy = false
            runOnUiThread { renderTab() }
        }.start()
    }

    private fun showAbout() {
        AlertDialog.Builder(this).setTitle("SEVT AI Voice Companion")
            .setMessage("Version ${Config.APP_VERSION} (${Config.APP_BUILD})\nPackage com.sinistero.sevt.voicecompanion\n\nOfficial SEVT mobile companion. Local Vosk recognition, dual-action microphone, secure bridge.")
            .setPositiveButton("Close", null).show()
    }

    private fun testEngine() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11); return
        }
        toast("Testing local Vosk engine for 2 seconds…")
        EngineSelfTest.run(this) { ok, message ->
            runOnUiThread { toast(if (ok) message else "Engine test failed: $message") }
        }
    }

    private fun testMicrophone() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11); return
        }
        toast("Testing microphone for 2 seconds…")
        Thread {
            val rate = 16000
            val min = android.media.AudioRecord.getMinBufferSize(rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT)
            val rec = android.media.AudioRecord(android.media.MediaRecorder.AudioSource.VOICE_RECOGNITION, rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT, maxOf(min * 2, 6400))
            try {
                rec.startRecording()
                val buf = ShortArray(1600); val end = System.currentTimeMillis() + 2000
                var peak = 0.0; var frames = 0
                while (System.currentTimeMillis() < end) {
                    val n = rec.read(buf, 0, buf.size); if (n <= 0) continue
                    for (i in 0 until n) peak = maxOf(peak, Math.abs(buf[i] / 32768.0)); frames += n
                }
                DiagLog.add("MIC", "Microphone test frames=$frames peak=${"%.3f".format(peak)}")
                runOnUiThread { toast(if (peak > 0.01) "Microphone captured audio (peak ${"%.3f".format(peak)})" else "Microphone opened but no signal was detected") }
            } catch (e: Exception) {
                DiagLog.add("MIC", "Microphone test failed: ${e.message}", "ERROR")
                runOnUiThread { toast("Microphone test failed") }
            } finally { try { rec.stop() } catch (e: Exception) {}; rec.release() }
        }.start()
    }

    private fun tick() {
        updateHeader()
        updateModelStatus()
        if (tab == "home") {
            val st = homeStatus ?: return
            val mic = micButton ?: return
            val running = VoiceService.running
            val continuous = VoiceService.continuous
            val ptt = VoiceService.pttActive
            mic.active = running || ptt
            mic.hapticsEnabled = CompanionPrefs.hapticsEnabled(this)
            mic.visualState = when {
                VoiceService.error.isNotBlank() && !running -> "error"
                ptt -> "ptt"
                VoiceService.visualState == "processing" || VoiceService.visualState == "initializing" || VoiceService.visualState == "success" -> VoiceService.visualState
                continuous || running -> "listening"
                else -> "disabled"
            }
            wave?.active = VoiceService.listening || ptt
            wave?.level = VoiceService.level
            st.text = when {
                VoiceService.error.isNotBlank() && !running -> "Error: " + VoiceService.error
                ptt -> "Push-to-Talk — release to send"
                continuous -> "Listening · " + (CompanionPrefs.wakePhrases(this).firstOrNull() ?: "wake phrase")
                running -> VoiceService.status
                else -> "Microphone off · tap to start"
            }
            st.setTextColor(when {
                VoiceService.error.isNotBlank() && !running -> red
                ptt -> blue
                continuous -> gold
                else -> muted
            })
        }
        if (terminalOverlay != null) refreshTerminal()
    }

    private fun updateHeader() {
        val signed = CompanionPrefs.userId(this).isNotBlank()
        headerUser.text = if (signed) "Signed in · " + CompanionPrefs.email(this).substringBefore("@") else "Signed out"
        headerUser.setTextColor(if (signed) green else muted)
        val paired = CompanionPrefs.pairCode(this).isNotBlank()
        headerPair.text = if (paired) "Paired · " + CompanionPrefs.targetName(this).take(18) else "Unpaired"
        headerPair.setTextColor(if (paired) green else muted)
        headerListen.text = when {
            VoiceService.pttActive -> "Push-to-Talk"
            VoiceService.listening || VoiceService.continuous -> "Listening"
            VoiceService.running -> "Starting"
            else -> "Stopped"
        }
        headerListen.setTextColor(if (VoiceService.running) gold else muted)
    }

    // ---------------- Setup wizard ----------------
    private fun showWizard() {
        wizardStep = 0
        val overlay = FrameLayout(this).apply { setBackgroundColor(dark) }
        wizardOverlay = overlay
        (root.parent as? ViewGroup)?.addView(overlay, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        if (root.parent == null) root.addView(overlay)
        renderWizard()
    }

    private fun renderWizard() {
        val overlay = wizardOverlay ?: return
        (overlay as FrameLayout).removeAllViews()
        val c = column()
        c.addView(label("SEVT", 14, gold, true))
        c.addView(label("AI Voice Companion", 26, textColor, true))
        c.addView(body("Step ${wizardStep + 1} of 5"))
        when (wizardStep) {
            0 -> {
                c.addView(label("Welcome", 20, textColor, true))
                c.addView(body("Set up secure account access, pair your Tesla browser, install the local recognition model, and test the microphone. Your account password is never stored."))
            }
            1 -> { c.addView(buildAuthCard()) }
            2 -> { c.addView(buildPairCard()) }
            3 -> {
                c.addView(label("Permissions & Model", 20, textColor, true))
                c.addView(body("Microphone: " + if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) "granted" else "required"))
                c.addView(body("Notifications: " + if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) "granted" else "optional"))
                c.addView(buildModelCard())
                c.addView(row(ghostButton("Grant microphone") { requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11) }, ghostButton("Install model") { installModel() }))
            }
            else -> {
                c.addView(label("Test your voice", 20, textColor, true))
                c.addView(body("Say “" + (CompanionPrefs.wakePhrases(this).firstOrNull() ?: "Hey, May!") + "” after starting listening. Physical recognition is reported in Activity."))
                c.addView(button("Start Listening") { if (prerequisitesOk()) startServiceAction(VoiceService.ACTION_START) })
            }
        }
        val next = button(if (wizardStep == 4) "Finish Setup" else "Continue") {
            if (wizardStep == 4) { CompanionPrefs.setSetupDone(this, true); dismissWizard(); return@button }
            if (wizardStep == 1 && CompanionPrefs.userId(this).isBlank()) { toast("Sign in to continue."); return@button }
            if (wizardStep == 2 && CompanionPrefs.pairCode(this).isBlank()) { toast("Pair to continue."); return@button }
            if (wizardStep == 3 && !ModelManager.isInstalled(this)) { toast("Install the model to continue."); return@button }
            wizardStep++; renderWizard()
        }
        c.addView(next)
        c.addView(ghostButton("Skip setup") { CompanionPrefs.setSetupDone(this, true); dismissWizard() })
        overlay.addView(scroll(c), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }

    private fun dismissWizard() {
        val o = wizardOverlay ?: return
        (o.parent as? ViewGroup)?.removeView(o)
        wizardOverlay = null
        renderTab()
    }

    // ---------------- Live diagnostic terminal ----------------
    private fun showTerminal() {
        if (terminalOverlay != null) { refreshTerminal(); return }
        val overlay = FrameLayout(this).apply { setBackgroundColor(dark) }
        terminalOverlay = overlay
        val c = column()
        c.addView(label("Live Diagnostic Terminal", 20, textColor, true))
        c.addView(body("Real runtime events. Credentials, tokens and raw audio are never logged."))
        val cats = listOf("ALL", "AUTH", "PAIR", "VOICE", "MIC", "WAKE", "PTT", "BRIDGE", "ACK", "MODEL", "SYNC", "SYSTEM", "UPDATE")
        val sevs = listOf("ALL", "INFO", "WARN", "ERROR")
        val cat = Spinner(this).apply { adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, cats); setBackgroundColor(panel2) }
        val sev = Spinner(this).apply { adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, sevs); setBackgroundColor(panel2) }
        cat.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: View?, pos: Int, id: Long) { terminalFilterCat = cats[pos]; refreshTerminal() }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        sev.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: View?, pos: Int, id: Long) { terminalFilterSev = sevs[pos]; refreshTerminal() }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        c.addView(row(cat, sev))
        val search = field("Search events", InputType.TYPE_CLASS_TEXT)
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, d: Int) {}
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, d: Int) { terminalSearch = s?.toString().orEmpty(); refreshTerminal() }
            override fun afterTextChanged(s: Editable?) {}
        })
        c.addView(search)
        val log = label("", 10, Color.rgb(205, 214, 224), false).apply {
            typeface = android.graphics.Typeface.MONOSPACE; setTextIsSelectable(true); setPadding(dp(8), dp(8), dp(8), dp(8))
            background = rounded(Color.rgb(5, 8, 11), 10f, line)
        }
        terminalLog = log
        val sv = ScrollView(this).apply { addView(log); layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f) }
        c.addView(sv)
        val pauseBtn = ghostButton(if (terminalAutoScroll) "Pause scroll" else "Resume scroll") {
            terminalAutoScroll = !terminalAutoScroll
            terminalPauseBtn?.text = if (terminalAutoScroll) "Pause scroll" else "Resume scroll"
            refreshTerminal()
        }
        terminalPauseBtn = pauseBtn
        c.addView(row(pauseBtn, ghostButton("Clear") { DiagLog.clear(); refreshTerminal() }))
        c.addView(row(
            ghostButton("Copy") { copyText(DiagLog.exportTxt(currentEvents())); toast("Sanitized logs copied") },
            ghostButton("Export TXT") { shareText(DiagLog.exportTxt(currentEvents()), "text/plain", "sevt-diagnostics.txt") }
        ))
        c.addView(row(
            ghostButton("Export JSON") { shareText(DiagLog.exportJson(currentEvents()), "application/json", "sevt-diagnostics.json") },
            ghostButton("Close") { closeTerminal() }
        ))
        overlay.addView(c, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        (root.parent as? ViewGroup)?.addView(overlay, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        if (root.parent == null) root.addView(overlay)
        refreshTerminal()
    }

    private fun currentEvents(): List<DiagLog.Event> = DiagLog.snapshot().filter { e ->
        (terminalFilterCat == "ALL" || e.category == terminalFilterCat) &&
            (terminalFilterSev == "ALL" || e.severity == terminalFilterSev) &&
            (terminalSearch.isBlank() || e.message.contains(terminalSearch, true) || e.category.contains(terminalSearch, true))
    }

    private fun refreshTerminal() {
        val log = terminalLog ?: return
        log.text = if (currentEvents().isEmpty()) "No events match the current filter." else currentEvents().joinToString("\n") { DiagLog.format(it) }
        if (terminalAutoScroll && !terminalPaused) {
            (log.parent as? ScrollView)?.post { (log.parent as? ScrollView)?.fullScroll(View.FOCUS_DOWN) }
        }
    }

    private fun closeTerminal() {
        val o = terminalOverlay ?: return
        (o.parent as? ViewGroup)?.removeView(o)
        terminalOverlay = null; terminalLog = null
    }

    private fun copyText(text: String) {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("SEVT diagnostics", text))
    }

    private fun shareText(text: String, type: String, name: String) {
        val i = Intent(Intent.ACTION_SEND).apply {
            this.type = type
            putExtra(Intent.EXTRA_TEXT, text)
            putExtra(Intent.EXTRA_SUBJECT, name)
        }
        startActivity(Intent.createChooser(i, "Export diagnostics"))
        DiagLog.add("SYSTEM", "Diagnostics exported as $type")
    }

    private fun maybeRequestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 12)
        }
    }

    private fun toast(t: String) {
        runOnUiThread { android.widget.Toast.makeText(this, t, android.widget.Toast.LENGTH_SHORT).show() }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        DiagLog.add("MIC", if (granted) "Microphone permission granted" else "Microphone permission denied", if (granted) "INFO" else "ERROR")
        if (wizardOverlay != null) renderWizard()
    }
}
