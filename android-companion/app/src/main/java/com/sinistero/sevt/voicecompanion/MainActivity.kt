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
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {
    private val handler = Handler(Looper.getMainLooper())
    private val dark = Color.rgb(12, 11, 10)
    private val panel = Color.rgb(23, 21, 18)
    private val panel2 = Color.rgb(34, 30, 25)
    private val line = Color.rgb(62, 53, 42)
    private val textColor = Color.rgb(242, 244, 247)
    private val muted = Color.rgb(170, 159, 145)
    private val gold = Color.rgb(239, 184, 82)
    private val green = Color.rgb(67, 176, 107)
    private val red = Color.rgb(220, 90, 80)
    private val blue = Color.rgb(46, 168, 255)

    private lateinit var content: FrameLayout
    private lateinit var root: LinearLayout
    private lateinit var navBar: LinearLayout
    private lateinit var tabHome: LinearLayout
    private lateinit var tabDevices: LinearLayout
    private lateinit var tabActivity: LinearLayout
    private lateinit var tabSettings: LinearLayout
    private lateinit var headerUser: TextView
    private lateinit var headerPair: TextView
    private lateinit var headerListen: TextView

    private var tab = "home"
    private var resumed = false
    private var devicesSig = ""
    private val presenceTicker = object : Runnable {
        override fun run() {
            if (resumed && SessionManager.hasSession(this@MainActivity) && CompanionPrefs.userId(this@MainActivity).isNotBlank()) {
                itdmRefreshQuiet()
            }
            handler.postDelayed(this, 15000)
        }
    }
    private var authBusy = false
    private var pairBusy = false
    private var updateBusy = false

    private var accountEmail: EditText? = null
    private var accountPass: EditText? = null
    private var authButton: Button? = null
    private var authErrorText: TextView? = null

    private var pairInput: EditText? = null
    private var pairButton: Button? = null
    private var pairErrorText: TextView? = null

    private var micButton: MicButton? = null
    private var wave: WaveView? = null
    private var homeStatus: TextView? = null
    private var homeTargetStatus: TextView? = null
    private var homeLastCommand: TextView? = null
    private var homeLastResult: TextView? = null

    // Inline status views for Settings to prevent full screen re-rendering / scroll jumping
    private var modelStatusText: TextView? = null
    private var connectionStatusText: TextView? = null
    private var updateStatusText: TextView? = null
    private var diagSttStatusText: TextView? = null
    private var diagWakeStatusText: TextView? = null

    // Active diagnostic sessions
    private var activeSttSession: VoiceDiagnostics.TestSession? = null
    private var activeWakeSession: VoiceDiagnostics.TestSession? = null

    private var wizardStep = 0
    private var wizardOverlay: View? = null
    private var terminalOverlay: View? = null
    private var terminalLog: TextView? = null
    private var terminalAutoScroll = true
    private var terminalPaused = false
    private var terminalFilterCat = "ALL"
    private var terminalFilterSev = "ALL"
    private var terminalSearch = ""
    private var terminalPauseBtn: Button? = null

    private var systemNavInsetBottom = 0
    private var devCodeInput: EditText? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        buildShell()
        renderTab()

        handler.post(object : Runnable {
            override fun run() {
                tick()
                handler.postDelayed(this, 700)
            }
        })

        maybeRequestNotificationPermission()

        // Reconcile any pending installation and show a genuine post-update result.
        checkPostUpdate()

        if (!CompanionPrefs.setupDone(this)) {
            handler.postDelayed({ showWizard() }, 500)
        }
        // IAUS 2.0: update discovery is global — welcome, onboarding, signed-out.
        handler.postDelayed({ autoCheckUpdates() }, 1400)

        if (!ModelManager.isInstalled(this)) {
            DiagLog.add("MODEL", "Recognition model not installed", "WARN")
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun rounded(color: Int, radius: Float = 16f, stroke: Int? = null): GradientDrawable =
        GradientDrawable().apply {
            setColor(color)
            cornerRadius = radius * resources.displayMetrics.density
            if (stroke != null) setStroke(dp(1), stroke)
        }

    private fun buildShell() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(dark)
        }

        // WindowInsets handling for status bar, display cutout, and 3-button system nav
        root.setOnApplyWindowInsetsListener { _, insets ->
            val topInset: Int
            val botInset: Int
            if (Build.VERSION.SDK_INT >= 30) {
                val sysBars = insets.getInsets(android.view.WindowInsets.Type.systemBars())
                topInset = sysBars.top
                botInset = sysBars.bottom
            } else {
                @Suppress("DEPRECATION")
                topInset = if (Build.VERSION.SDK_INT >= 28) {
                    insets.displayCutout?.safeInsetTop ?: insets.systemWindowInsetTop
                } else insets.systemWindowInsetTop
                @Suppress("DEPRECATION")
                botInset = insets.systemWindowInsetBottom
            }
            systemNavInsetBottom = botInset

            root.setPadding(0, maxOf(topInset, dp(10)), 0, 0)
            navBar.setPadding(dp(6), dp(6), dp(6), maxOf(botInset, dp(8)))
            insets
        }

        // Header: Row 1 = Logo + Title; Row 2 = Clear Status Badges
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(6), dp(16), dp(8))
        }

        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val logo = ImageView(this).apply {
            setImageResource(R.drawable.sevt_logo)
            scaleType = ImageView.ScaleType.FIT_START
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        topRow.addView(logo, LinearLayout.LayoutParams(dp(102), dp(34)).apply { rightMargin = dp(12) })
        topRow.addView(label("Voice Companion", 16, textColor, true),
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        header.addView(topRow)

        // Row 2: Status chips (Account, Pairing, Voice)
        val statusRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(6), 0, 0)
        }
        headerUser = statusBadge("Signed out", muted)
        headerPair = statusBadge("Unpaired", muted)
        headerListen = statusBadge("Stopped", muted)

        statusRow.addView(headerUser, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { rightMargin = dp(4) })
        statusRow.addView(headerPair, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { rightMargin = dp(4) })
        statusRow.addView(headerListen, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        header.addView(statusRow)

        root.addView(header)
        root.addView(View(this).apply {
            setBackgroundColor(line)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1))
        })

        content = FrameLayout(this)
        root.addView(content, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        // Icon-based bottom navigation
        navBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(dark)
            setPadding(dp(6), dp(6), dp(6), dp(8))
        }

        tabHome = iconNavButton("⌂", "Home") { switchTab("home") }
        tabDevices = iconNavButton("⊞", "Devices") { switchTab("devices") }
        tabActivity = iconNavButton("⏱", "Activity") { switchTab("activity") }
        tabSettings = iconNavButton("⚙", "Settings") { switchTab("settings") }

        navBar.addView(tabHome, navLp())
        navBar.addView(tabDevices, navLp())
        navBar.addView(tabActivity, navLp())
        navBar.addView(tabSettings, navLp())
        root.addView(navBar)

        setContentView(root)
    }

    private fun navLp() = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)

    private fun iconNavButton(icon: String, text: String, action: () -> Unit): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(0, dp(6), 0, dp(6))
            minimumHeight = dp(48)
            contentDescription = text
            val ic = TextView(this@MainActivity).apply {
                this.text = icon
                textSize = 18f
                setTextColor(muted)
                gravity = Gravity.CENTER
            }
            val lbl = TextView(this@MainActivity).apply {
                this.text = text
                textSize = 10f
                typeface = android.graphics.Typeface.DEFAULT_BOLD
                setTextColor(muted)
                gravity = Gravity.CENTER
                setPadding(0, dp(2), 0, 0)
            }
            addView(ic)
            addView(lbl)
            setOnClickListener { action() }
        }
    }

    private fun statusBadge(text: String, color: Int): TextView = TextView(this).apply {
        this.text = text
        textSize = 10f
        typeface = android.graphics.Typeface.DEFAULT_BOLD
        setTextColor(color)
        gravity = Gravity.CENTER
        setPadding(dp(6), dp(3), dp(6), dp(3))
        background = rounded(panel2, 8f, line)
        maxLines = 1
        ellipsize = android.text.TextUtils.TruncateAt.END
    }

    private fun label(t: String, size: Int, color: Int, bold: Boolean): TextView = TextView(this).apply {
        text = t
        textSize = size.toFloat()
        setTextColor(color)
        if (bold) typeface = android.graphics.Typeface.DEFAULT_BOLD
        setPadding(0, dp(1), 0, dp(1))
    }

    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16), dp(14), dp(16), dp(14))
        background = rounded(panel, 16f, line)
        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lp.bottomMargin = dp(10)
        layoutParams = lp
    }

    private fun cardTitle(t: String): TextView = label(t, 11, gold, true).apply { setPadding(0, 0, 0, dp(4)) }
    private fun body(t: String): TextView = label(t, 12, muted, false)

    private fun button(t: String, action: () -> Unit): Button = Button(this).apply {
        text = t
        textSize = 12f
        setTextColor(dark)
        typeface = android.graphics.Typeface.DEFAULT_BOLD
        background = rounded(gold, 12f)
        setOnClickListener { action() }
    }

    private fun ghostButton(t: String, action: () -> Unit): Button = Button(this).apply {
        text = t
        textSize = 12f
        setTextColor(textColor)
        background = rounded(panel2, 12f, line)
        setOnClickListener { action() }
    }

    private fun row(vararg v: View) = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        v.forEach {
            addView(it, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(dp(3), dp(3), dp(3), dp(3))
            })
        }
    }

    private fun textRow(t: String): TextView = label(t, 12, textColor, false).apply { setPadding(0, dp(3), 0, dp(3)) }

    private fun scroll(contentView: View): ScrollView = ScrollView(this).apply {
        setBackgroundColor(dark)
        isFillViewport = true
        addView(contentView)
    }

    private fun column(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(14), dp(12), dp(14), dp(24))
    }

    private fun switchTab(t: String) {
        if (tab == t) return
        tab = t
        renderTab()
        DiagLog.add("SYSTEM", "Tab changed to $t")
    }

    private fun renderTab() {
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
        val pairs = listOf(
            tabHome to "home",
            tabDevices to "devices",
            tabActivity to "activity",
            tabSettings to "settings"
        )
        for ((layout, id) in pairs) {
            val active = (tab == id)
            val ic = layout.getChildAt(0) as? TextView
            val lbl = layout.getChildAt(1) as? TextView
            ic?.setTextColor(if (active) gold else muted)
            lbl?.setTextColor(if (active) gold else muted)
            layout.isSelected = active
            layout.background = if (active) rounded(panel2, 10f, line) else null
        }
    }

    // ---------------- Home Tab ----------------
    private fun renderHome(): View {
        val c = column()

        val signed = SessionManager.hasSession(this)
        val targetId = CompanionPrefs.targetDeviceId(this)
        val targetName = CompanionPrefs.targetName(this).ifBlank { "Selected device" }
        val target = card()
        target.addView(cardTitle("Command target"))
        target.addView(label(if (targetId.isBlank()) "No device selected" else targetName, 21, textColor, true))
        homeTargetStatus = body(Udcs.statusLabel(this))
        target.addView(homeTargetStatus)
        target.addView(ghostButton(if (targetId.isBlank()) "Choose device" else "Manage device") { switchTab("devices") })
        c.addView(target)

        if (!signed) c.addView(buildAuthCard())

        val micCard = card()
        micCard.addView(label(CompanionPrefs.assistantName(this), 24, textColor, true).apply {
            gravity = Gravity.CENTER_HORIZONTAL
        })

        val mic = MicButton(this).apply {
            contentDescription = "Microphone: tap for continuous listening, hold for Push-to-Talk"
            hapticsEnabled = CompanionPrefs.hapticsEnabled(this@MainActivity)
            visualState = VoiceService.visualState
        }
        micButton = mic

        val micLp = LinearLayout.LayoutParams(dp(150), dp(150)).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            topMargin = dp(2)
            bottomMargin = dp(4)
        }
        micCard.addView(mic, micLp)

        val wave = WaveView(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(36)).apply {
                topMargin = dp(4)
            }
        }
        this.wave = wave
        micCard.addView(wave)

        val st = label("Microphone off", 15, muted, true).apply {
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(0, dp(6), 0, dp(2))
        }
        homeStatus = st
        micCard.addView(st)

        micCard.addView(body("Tap to toggle listening. Hold for one second to speak, then release to send.").apply {
            gravity = Gravity.CENTER_HORIZONTAL
            textSize = 11f
        })

        mic.onTap = {
            if (prerequisitesOk()) {
                if (VoiceService.running && VoiceService.continuous) {
                    stopServiceAction()
                    st.text = "Stopping microphone…"
                } else {
                    startServiceAction(VoiceService.ACTION_START)
                    st.text = "Starting continuous listening…"
                }
            }
        }
        mic.onHoldStart = {
            if (prerequisitesOk()) {
                startServiceAction(VoiceService.ACTION_PTT_START)
                st.text = "Push-to-Talk active — speak command"
            }
        }
        mic.onHoldEnd = { cancelled ->
            if (!cancelled) {
                startServiceAction(VoiceService.ACTION_PTT_STOP)
                st.text = "Sending Push-to-Talk command…"
            } else {
                stopServiceAction()
                st.text = "Push-to-Talk cancelled"
            }
        }
        c.addView(micCard)

        val activity = card()
        activity.addView(cardTitle("Last command"))
        homeLastCommand = label("", 16, textColor, true)
        homeLastResult = body("")
        activity.addView(homeLastCommand)
        activity.addView(homeLastResult)
        activity.addView(ghostButton("Open activity") { switchTab("activity") })
        c.addView(activity)
        updateHomeCommand()

        return scroll(c)
    }

    private fun updateHomeCommand() {
        val target = Udcs.target(this)
        homeTargetStatus?.text = when {
            !SessionManager.hasSession(this) -> "Sign in to send commands"
            target == null -> "Choose a registered browser"
            target.revoked -> "Authorization revoked"
            !target.authorized -> "Authorization required"
            target.online -> "Authorized · recently seen"
            else -> "Authorized · offline"
        }
        val latest = CompanionPrefs.activity(this).firstOrNull()
        homeLastCommand?.text = latest?.optString("command") ?: "No commands yet"
        homeLastResult?.text = latest?.let { entry ->
            listOf(entry.optString("target"), entry.optString("status")).filter { it.isNotBlank() }.joinToString(" · ")
        }.orEmpty()
    }

    // ---------------- Authentication Card ----------------
    private fun buildAuthCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("MY ACCOUNT"))

        if (CompanionPrefs.userId(this).isNotBlank()) {
            val sessionOk = SessionManager.hasSession(this)
            val fresh = sessionOk && SessionManager.isFresh(this)
            val recentlyFailed = SessionManager.lastAuthFailureAt > 0 &&
                System.currentTimeMillis() - SessionManager.lastAuthFailureAt < 30 * 60 * 1000L
            when {
                !sessionOk || (recentlyFailed && !fresh) -> {
                    card.addView(label("● Sign-in required", 15, red, true))
                    card.addView(body("Your account session has expired and could not be renewed automatically. Sign in again to restore device authorization and voice commands."))
                    card.addView(button("Sign In Again") { signOut() })
                    return card
                }
                !fresh -> {
                    card.addView(label("● Signed In · Renewing session", 15, gold, true))
                    card.addView(body("The access token is being renewed automatically before it expires."))
                }
                else -> card.addView(label("● Signed In", 15, green, true))
            }
            val lockedId = TextView(this).apply {
                text = CompanionPrefs.email(this@MainActivity)
                textSize = 13f
                setTextColor(textColor)
                background = rounded(panel2, 10f, line)
                setPadding(dp(12), dp(10), dp(12), dp(10))
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    topMargin = dp(6)
                    bottomMargin = dp(6)
                }
            }
            card.addView(lockedId)
            card.addView(body("Session active. Sign out to switch accounts."))
            card.addView(button("Sign Out") { signOut() })
            return card
        }

        val (emailContainer, emailEt) = inputWithClear(
            hint = "Email or unique username",
            type = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS,
            isPassword = false
        )
        emailEt.setText(CompanionPrefs.email(this))
        accountEmail = emailEt
        card.addView(emailContainer)

        val (passContainer, passEt) = inputWithClear(
            hint = "Password",
            type = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD,
            isPassword = true
        )
        accountPass = passEt
        card.addView(passContainer)

        val err = label("", 11, red, false).apply {
            visibility = View.GONE
            setPadding(0, 0, 0, dp(6))
        }
        authErrorText = err
        card.addView(err)

        val b = button(if (authBusy) "Signing in…" else "Sign In") { signIn() }
        b.isEnabled = !authBusy
        authButton = b
        card.addView(b)

        card.addView(body("Use your registered SEVT email or unique username and your account password.").apply {
            textSize = 11f
            setPadding(0, dp(4), 0, 0)
        })
        return card
    }

    private fun inputWithClear(
        hint: String,
        type: Int,
        isPassword: Boolean
    ): Pair<LinearLayout, EditText> {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = rounded(panel2, 12f, line)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(8)
            }
            setPadding(dp(12), dp(2), dp(8), dp(2))
        }

        val et = EditText(this).apply {
            this.hint = hint
            inputType = type
            setSingleLine(true)
            setTextColor(textColor)
            setHintTextColor(muted)
            background = null
            setPadding(0, dp(8), 0, dp(8))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        container.addView(et)

        val clearBtn = TextView(this).apply {
            text = "✕"
            textSize = 14f
            setTextColor(muted)
            setPadding(dp(8), dp(8), dp(8), dp(8))
            visibility = if (et.text.isNullOrEmpty()) View.GONE else View.VISIBLE
            setOnClickListener {
                et.setText("")
            }
        }

        et.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, d: Int) {}
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, d: Int) {
                clearBtn.visibility = if (s.isNullOrEmpty()) View.GONE else View.VISIBLE
            }
            override fun afterTextChanged(s: Editable?) {}
        })
        container.addView(clearBtn)

        if (isPassword) {
            var visible = false
            val eyeBtn = TextView(this).apply {
                text = "👁"
                textSize = 15f
                setTextColor(muted)
                setPadding(dp(6), dp(8), dp(8), dp(8))
                setOnClickListener {
                    visible = !visible
                    val sel = et.selectionStart
                    et.inputType = if (visible) {
                        InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
                    } else {
                        InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                    }
                    et.setSelection(sel.coerceIn(0, et.text.length))
                    setTextColor(if (visible) gold else muted)
                }
            }
            container.addView(eyeBtn)
        }

        return Pair(container, et)
    }

    private fun signIn() {
        if (authBusy) return
        val id = accountEmail?.text?.toString()?.trim().orEmpty()
        val pw = accountPass?.text?.toString().orEmpty()
        if (id.isBlank() || pw.isBlank()) {
            authErrorText?.text = "Please enter both username/email and password."
            authErrorText?.visibility = View.VISIBLE
            return
        }

        authBusy = true
        authButton?.text = "Signing in…"
        authButton?.isEnabled = false
        authErrorText?.visibility = View.GONE
        accountEmail?.isEnabled = false
        accountPass?.isEnabled = false

        DiagLog.add("AUTH", "Authentication request started")
        Thread {
            SupabaseClient.signInWithIdentifier(id, pw).onSuccess { s ->
                CompanionPrefs.setTokens(this, s.accessToken, s.refreshToken, s.expiresIn)
                CompanionPrefs.setAccount(this, s.userId, s.email.ifBlank { id })
                SupabaseClient.fetchSettings(s.accessToken, s.userId).onSuccess {
                    CompanionPrefs.applySettings(this, it)
                }
                DiagLog.add("AUTH", "Authentication successful")
                runOnUiThread {
                    authBusy = false
                    accountPass = null
                    if (wizardOverlay != null) renderWizard() else renderTab()
                    toast("Signed in successfully")
                }
            }.onFailure { e ->
                failAuth(e.message ?: "Invalid username or password. Please try again.")
            }
        }.start()
    }

    private fun failAuth(errorMessage: String) {
        DiagLog.add("AUTH", "Authentication failed: $errorMessage", "ERROR")
        runOnUiThread {
            authBusy = false
            accountEmail?.isEnabled = true
            accountPass?.isEnabled = true
            authButton?.text = "Sign In"
            authButton?.isEnabled = true
            authErrorText?.text = errorMessage
            authErrorText?.visibility = View.VISIBLE
            // Note: DO NOT re-render tab or wizard! Input fields are preserved!
            toast(errorMessage)
        }
    }

    private fun signOut() {
        stopServiceAction()
        CompanionPrefs.clearAccount(this)
        DiagLog.add("AUTH", "Signed out; session and pairing cleared")
        renderTab()
        toast("Signed out")
    }

    private fun prerequisitesOk(): Boolean {
        if (CompanionPrefs.userId(this).isBlank()) {
            toast("Sign in first.")
            switchTab("settings")
            return false
        }
        if (!Udcs.canStartRecognition(this)) {
            toast("Sign in first.")
            switchTab("settings")
            return false
        }
        if (Udcs.target(this) == null) {
            toast("No target selected — listening locally. Choose a target to execute commands.")
            switchTab("devices")
        }
        if (!ModelManager.isInstalled(this)) {
            toast("Install the local recognition model first.")
            switchTab("settings")
            return false
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11)
            return false
        }
        return true
    }

    private fun startServiceAction(action: String) {
        val i = Intent(this, VoiceService::class.java).setAction(action)
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i) else startService(i)
    }

    private fun stopServiceAction() {
        try {
            startService(Intent(this, VoiceService::class.java).setAction(VoiceService.ACTION_STOP))
        } catch (e: Exception) {}
    }

    // ---------------- Devices Tab ----------------
    private fun renderDevices(): View {
        val c = column()
        c.addView(label("Devices", 26, textColor, true))
        c.addView(body("Authorize this phone on the target browser, then select where commands go."))
        if (!SessionManager.hasSession(this)) {
            c.addView(buildAuthCard())
            return scroll(c)
        }
        c.addView(buildTargetCard())
        c.addView(buildAddDeviceCard())
        c.addView(buildDeviceListCard())
        c.addView(ghostButton("Refresh devices") { itdmRefreshDevices { renderTab() } })
        return scroll(c)
    }

    private fun buildAudioInputCard(): LinearLayout {
        val audioCard = card()
        audioCard.addView(cardTitle("AUDIO INPUT ROUTING"))
        val input = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_dropdown_item,
                listOf("Phone microphone (baseline)", "Bluetooth vehicle microphone (if exposed)")
            )
            setSelection(if (CompanionPrefs.audioInput(this@MainActivity) == "bluetooth") 1 else 0)
            setBackgroundColor(panel2)
        }
        input.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: View?, pos: Int, id: Long) {
                CompanionPrefs.setAudioInput(this@MainActivity, if (pos == 1) "bluetooth" else "phone")
                if (pos == 1) toast("Bluetooth vehicle microphone is used when route is active.")
            }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        audioCard.addView(input)
        return audioCard
    }

    private fun itdmTypeLabel(t: String): String = when (t) {
        "vehicle" -> "Vehicle"; "desktop" -> "Desktop"; "laptop" -> "Laptop"
        "mobile" -> "Mobile"; "tablet" -> "Tablet"; else -> "Other browser"
    }

    private fun itdmOnline(lastSeen: String): Boolean = Udcs.isRecent(lastSeen)

    private fun itdmDevices(): List<org.json.JSONObject> {
        return try {
            val arr = org.json.JSONArray(CompanionPrefs.devicesJson(this))
            (0 until arr.length()).map { arr.getJSONObject(it) }
        } catch (e: Exception) { emptyList() }
    }

    private fun itdmRefreshDevices(done: () -> Unit) {
        val uid = CompanionPrefs.userId(this)
        if (!SessionManager.hasSession(this) || uid.isBlank()) { toast("Sign in first"); return }
        Thread {
            val key = CompanionPrefs.controllerKey(this)
            val res = SessionManager.run(this) { t ->
                SupabaseClient.itdmList(t, key)?.let { Result.success(it) }
                    ?: Result.failure(Exception("Device list unavailable"))
            }
            res.onSuccess { arr -> CompanionPrefs.setDevicesJson(this, arr.toString()) }
                .onFailure { e ->
                    DiagLog.add("TARGET", "Device list failed: ${e.message}", "WARN")
                    runOnUiThread { toast(SessionManager.friendly(e)) }
                }
            runOnUiThread { done() }
        }.start()
    }

    private fun itdmRefreshQuiet() {
        val uid = CompanionPrefs.userId(this)
        if (uid.isBlank()) return
        Thread {
            val key = CompanionPrefs.controllerKey(this)
            val res = SessionManager.run(this) { t ->
                SupabaseClient.itdmList(t, key)?.let { Result.success(it) }
                    ?: Result.failure(Exception("Device list unavailable"))
            }
            res.onSuccess { arr ->
                CompanionPrefs.setDevicesJson(this, arr.toString())
                val sig = devicesSignature(arr)
                val changed = sig != devicesSig
                devicesSig = sig
                DiagLog.add("TARGET", "Presence snapshot updated (" + arr.length() + " devices)")
                runOnUiThread {
                    updateHeader()
                    if (changed && (tab == "devices" || tab == "home")) renderTab()
                }
            }
        }.start()
    }

    /** Identity plus authorization plus online bucket, so re-rendering only
     *  happens when something the owner can see actually changed. */
    private fun devicesSignature(arr: JSONArray): String {
        val sb = StringBuilder()
        val now = System.currentTimeMillis()
        for (i in 0 until arr.length()) {
            val d = arr.optJSONObject(i) ?: continue
            val seen = Udcs.seenMillis(d.optString("last_seen_at"))
            val online = seen > 0 && now - seen < Udcs.ONLINE_WINDOW_MS
            sb.append(d.optString("id")).append(':')
                .append(d.optBoolean("revoked")).append(':')
                .append(online).append(';')
        }
        return sb.toString()
    }

    override fun onResume() {
        super.onResume()
        resumed = true
        handler.post(presenceTicker)
        if (SessionManager.hasSession(this)) itdmRefreshQuiet()
    }

    override fun onPause() {
        resumed = false
        handler.removeCallbacks(presenceTicker)
        super.onPause()
    }

    private fun buildTargetCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("ACTIVE COMMAND TARGET"))
        val id = CompanionPrefs.targetDeviceId(this)
        val name = CompanionPrefs.targetName(this)
        val type = CompanionPrefs.targetDeviceType(this)
        val target = Udcs.target(this)
        if (id.isBlank() || target == null) {
            card.addView(label("No Active Target", 17, red, true))
            card.addView(body("Choose an authorized device below. Voice recognition still runs locally, but commands are not delivered without a target."))
        } else {
            card.addView(label(name.ifBlank { "Selected device" }, 18, textColor, true))
            val state = when {
                target.revoked -> "Revoked \u00b7 will not execute"
                !target.authorized -> "Authorization required"
                target.online -> "Authorized · recently seen"
                else -> "Offline \u00b7 will not execute"
            }
            card.addView(body(itdmTypeLabel(type) + " \u00b7 " + state))
            if (!target.authorized) {
                card.addView(label(
                    if (target.revoked) "This target's authorization was revoked. Re-authorize it from the target's Device Management."
                    else "Authorize this controller on the target before commands can execute.",
                    11, red, false
                ))
            } else if (!target.online) {
                card.addView(label("Reconnect this browser before sending a command.", 11, gold, false))
            }
        }
        return card
    }

    private fun buildDeviceListCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("AUTHORIZED DEVICES"))
        val devices = itdmDevices()
        if (devices.isEmpty()) {
            card.addView(body("No devices yet. On the target browser open SEVT \u2192 Settings \u2192 AI \u2192 Device Management and press \u201cAuthorize a controller\u201d."))
            return card
        }
        val current = CompanionPrefs.targetDeviceId(this)
        devices.forEach { d ->
            val id = d.optString("id")
            val nm = d.optString("name", "Unnamed")
            val ty = d.optString("device_type", "other")
            val online = itdmOnline(d.optString("last_seen_at"))
            val isSelf = d.optBoolean("is_self", false)
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12), dp(10), dp(12), dp(10))
                background = rounded(if (id == current) Color.argb(28, 240, 168, 32) else panel2, 12f, if (id == current) gold else line)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(8) }
            }
            val title = label(nm + (if (isSelf) " (this phone)" else ""), 15, textColor, true)
            row.addView(title)
            val state = when {
                d.optBoolean("revoked") -> "Revoked"
                d.has("granted") && !d.optBoolean("granted") -> "Authorization required"
                online -> "Recently seen"
                else -> "Offline"
            }
            row.addView(body(listOf(itdmTypeLabel(ty), state, id.takeLast(8)).joinToString(" · ")))
            val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(6), 0, 0) }
            actions.addView(button(if (id == current) "Selected" else "Select") {
                CompanionPrefs.setTargetDevice(this, id, nm, ty)
                DiagLog.add("TARGET", "Active target set to $nm")
                toast("Target: $nm")
                renderTab()
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            actions.addView(ghostButton("Rename") {
                val input = EditText(this).apply { setText(nm); setSingleLine(true) }
                AlertDialog.Builder(this).setTitle("Rename device").setView(input)
                    .setPositiveButton("Save") { _, _ ->
                        val newName = input.text.toString().trim()
                        if (newName.isBlank()) return@setPositiveButton
                        if (!SessionManager.hasSession(this)) return@setPositiveButton
                        Thread {
                            val res = SessionManager.run(this) { t ->
                                if (SupabaseClient.itdmRename(t, id, newName)) Result.success(true)
                                else Result.failure(Exception("Rename failed"))
                            }
                            res.onSuccess {
                                if (id == CompanionPrefs.targetDeviceId(this)) CompanionPrefs.setTargetDevice(this, id, newName, ty)
                                runOnUiThread { itdmRefreshDevices { renderTab() } }
                            }.onFailure { e ->
                                runOnUiThread { toast(SessionManager.friendly(e)) }
                            }
                        }.start()
                    }.setNegativeButton("Cancel", null).show()
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { leftMargin = dp(6) })
            row.addView(actions)
            if (!isSelf) {
                row.addView(ghostButton("Revoke") {
                    AlertDialog.Builder(this).setTitle("Revoke device")
                        .setMessage("Stop sending commands to $nm?")
                        .setPositiveButton("Revoke") { _, _ ->
                            if (!SessionManager.hasSession(this)) return@setPositiveButton
                            Thread {
                                val res = SessionManager.run(this) { t ->
                                    if (SupabaseClient.itdmRevoke(t, id)) Result.success(true)
                                    else Result.failure(Exception("Revoke failed"))
                                }
                                res.onSuccess {
                                    if (id == CompanionPrefs.targetDeviceId(this)) CompanionPrefs.setTargetDevice(this, "", "", "")
                                    runOnUiThread { itdmRefreshDevices { renderTab() } }
                                }.onFailure { e ->
                                    runOnUiThread { toast(SessionManager.friendly(e)) }
                                }
                            }.start()
                        }.setNegativeButton("Cancel", null).show()
                })
            }
            card.addView(row)
        }
        return card
    }

    private fun buildAddDeviceCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("ADD DEVICE"))
        card.addView(body("On the device you want to control: SEVT \u2192 Settings \u2192 AI \u2192 Device Management \u2192 \u201cAuthorize a controller\u201d. Enter its 6-digit code here."))
        val (codeBox, codeEt) = inputWithClear("6-digit authorization code", InputType.TYPE_CLASS_NUMBER, false)
        devCodeInput = codeEt
        card.addView(codeBox)
        card.addView(button("Authorize Device") {
            val code = devCodeInput?.text?.toString()?.trim().orEmpty()
            if (code.length != 6) { toast("Enter the 6-digit code"); return@button }
            val uid = CompanionPrefs.userId(this)
            if (!SessionManager.hasSession(this) || uid.isBlank()) { toast("Sign in first"); return@button }
            toast("Authorizing\u2026")
            Thread {
                val res = SessionManager.run(this) { t ->
                    SupabaseClient.itdmRedeem(t, code, CompanionPrefs.controllerKey(this))
                }
                res.onSuccess { d ->
                    val id = d.optString("id"); val nm = d.optString("name"); val ty = d.optString("device_type", "other")
                    if (CompanionPrefs.targetDeviceId(this).isBlank()) CompanionPrefs.setTargetDevice(this, id, nm, ty)
                    DiagLog.add("TARGET", "Device authorized: $nm")
                    runOnUiThread { devCodeInput?.setText(""); itdmRefreshDevices { renderTab() }; toast("Device successfully authorized: $nm") }
                }.onFailure { e ->
                    DiagLog.add("TARGET", "Authorization failed: ${e.message}", "WARN")
                    runOnUiThread { toast(SessionManager.friendly(e)) }
                }
            }.start()
        })
        return card
    }

    private fun buildPairCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("TARGET AUTHORIZATION"))

        val target = Udcs.target(this)
        if (target != null) {
            val state = when {
                target.revoked -> "● Revoked" to red
                !target.authorized -> "● Authorization required" to gold
                target.online -> "● Authorized · Online" to green
                else -> "● Authorized · Offline" to gold
            }
            card.addView(label(state.first, 15, state.second, true))
            val isDesktop = target.name.contains("PC", ignoreCase = true) || target.name.contains("Desktop", ignoreCase = true)
            val targetKind = if (isDesktop) "Desktop Session" else "Vehicle Session"
            card.addView(label(target.name.ifBlank { "Selected device" }, 16, textColor, true))
            card.addView(body("Target type: $targetKind"))
            if (!target.authorized) {
                card.addView(body("Open Device Management on this target and authorize this controller to restore command delivery."))
            } else {
                card.addView(body("Commands execute only on this target. Other signed-in browsers ignore them."))
            }
            card.addView(button("Change Target") { switchTab("devices") })
            card.addView(ghostButton("Clear Target Selection") { clearTarget() })
            card.addView(ghostButton("Reauthorize from Target") { switchTab("devices") })
            return card
        }

        if (CompanionPrefs.pairCode(this).isNotBlank()) {
            card.addView(label("● Legacy bridge paired", 15, green, true))
            card.addView(label(CompanionPrefs.targetName(this), 16, textColor, true))
            card.addView(body("No ITDM target selected. Choose one under Devices to enable routed execution."))
            card.addView(ghostButton("Clear Legacy Pairing") { unpair() })
            return card
        }

        card.addView(body("Pick an authorized device under Devices. A 6-digit code is only needed for the legacy browser bridge."))

        val (codeContainer, codeEt) = inputWithClear(
            hint = "6-digit pairing code",
            type = InputType.TYPE_CLASS_NUMBER,
            isPassword = false
        )
        codeEt.setText(CompanionPrefs.pairCode(this))
        pairInput = codeEt
        card.addView(codeContainer)

        val err = label("", 11, red, false).apply {
            visibility = View.GONE
            setPadding(0, 0, 0, dp(4))
        }
        pairErrorText = err
        card.addView(err)

        val b = button(if (pairBusy) "Pairing…" else "Pair This Phone") { pair() }
        b.isEnabled = !pairBusy
        pairButton = b
        card.addView(b)
        return card
    }

    private fun pair() {
        if (pairBusy) return
        val code = pairInput?.text?.toString()?.trim().orEmpty()
        if (code.length != 6) {
            pairErrorText?.text = "Enter a valid 6-digit pairing code from SEVT."
            pairErrorText?.visibility = View.VISIBLE
            return
        }
        val uid = CompanionPrefs.userId(this)
        if (!SessionManager.hasSession(this) || uid.isBlank()) {
            pairErrorText?.text = "Sign in first before pairing."
            pairErrorText?.visibility = View.VISIBLE
            return
        }

        pairBusy = true
        pairButton?.text = "Pairing…"
        pairButton?.isEnabled = false
        pairErrorText?.visibility = View.GONE
        pairInput?.isEnabled = false

        DiagLog.add("PAIR", "Pairing attempt with code $code")
        Thread {
            SessionManager.run(this) { t -> SupabaseClient.fetchSettings(t, uid) }.onSuccess { data ->
                val bridge = data.optJSONObject("voiceBridge")
                val serverCode = bridge?.optString("code") ?: ""
                val targetId = bridge?.optString("targetId") ?: ""
                val targetName = bridge?.optString("targetName", "SEVT Browser Session") ?: "SEVT Browser Session"

                if (serverCode != code) {
                    DiagLog.add("PAIR", "Pairing code mismatch (entered: $code)", "WARN")
                    runOnUiThread {
                        pairBusy = false
                        pairInput?.isEnabled = true
                        pairButton?.text = "Pair This Phone"
                        pairButton?.isEnabled = true
                        pairErrorText?.text = "Pairing code expired or invalid. If updated recently, refresh the SEVT browser."
                        pairErrorText?.visibility = View.VISIBLE
                        toast("Pairing code invalid or expired")
                    }
                } else {
                    CompanionPrefs.setPairCode(this, code)
                    CompanionPrefs.setTarget(this, targetId, targetName)
                    DiagLog.add("PAIR", "Target authorization confirmed: $targetName")
                    runOnUiThread {
                        pairBusy = false
                        pairInput = null
                        if (wizardOverlay != null) renderWizard() else renderTab()
                        toast("Paired to $targetName")
                    }
                }
            }.onFailure { e ->
                DiagLog.add("PAIR", "Pairing check failed: ${e.message}", "ERROR")
                runOnUiThread {
                    pairBusy = false
                    pairInput?.isEnabled = true
                    pairButton?.text = "Pair This Phone"
                    pairButton?.isEnabled = true
                    pairErrorText?.text = "Network error: ${e.message}"
                    pairErrorText?.visibility = View.VISIBLE
                    toast("Pairing check failed")
                }
            }
        }.start()
    }

    private fun clearTarget() {
        stopServiceAction()
        CompanionPrefs.setTargetDevice(this, "", "", "")
        DiagLog.add("TARGET", "Target selection cleared; recognition remains available")
        renderTab()
        toast("Target cleared — listening locally")
    }

    private fun unpair() {
        stopServiceAction()
        CompanionPrefs.setPairCode(this, "")
        CompanionPrefs.setTarget(this, "", "")
        DiagLog.add("PAIR", "Unpaired; target access revoked")
        renderTab()
        toast("Unpaired")
    }

    // ---------------- Activity Tab ----------------
    private fun renderActivity(): View {
        val c = column()
        c.addView(label("Activity", 26, textColor, true))

        val entries = CompanionPrefs.activity(this)
        if (entries.isEmpty()) {
            c.addView(body("No command activity recorded yet."))
        } else {
            val fmt = SimpleDateFormat("dd MMM HH:mm:ss", Locale.getDefault())
            entries.forEach { e ->
                val card = card()
                card.addView(label(e.optString("command", "—"), 15, textColor, true))
                val ts = fmt.format(Date(e.optLong("at", System.currentTimeMillis())))
                val src = e.optString("source", "—")
                val tgt = e.optString("target", "—")
                card.addView(body("$ts · $src · $tgt"))

                val st = e.optString("status", "—")
                val reply = e.optString("reply")
                card.addView(label(st, 12, when (st.lowercase(Locale.US)) {
                    "executed" -> green
                    "failed", "rejected", "expired" -> red
                    "delivered" -> blue
                    else -> muted
                }, true))
                if (reply.isNotBlank()) card.addView(body(reply))
                val id = e.optString("id")
                if (id.isNotBlank()) card.addView(ghostButton("Command details") {
                    AlertDialog.Builder(this).setTitle("Command details")
                        .setMessage(listOf(e.optString("command"), st, tgt, ts, id).joinToString("\n"))
                        .setPositiveButton("Close", null).show()
                })
                c.addView(card)
            }
            c.addView(ghostButton("Clear history") {
                AlertDialog.Builder(this).setTitle("Clear activity history?")
                    .setMessage("This clears the saved command history on this phone.")
                    .setNegativeButton("Cancel", null)
                    .setPositiveButton("Clear") { _, _ ->
                        CompanionPrefs.clearActivity(this)
                        renderTab()
                    }.show()
            })
        }
        return scroll(c)
    }

    // ---------------- Settings Tab ----------------
    private fun renderSettings(): View {
        val c = column()
        c.addView(label("Settings", 26, textColor, true))

        // Account
        c.addView(buildAuthCard())

        // Pairing Shortcut
        val pairShortcut = card()
        pairShortcut.addView(cardTitle("PAIRING & DEVICES"))
        pairShortcut.addView(body("Status: " + Udcs.statusLabel(this)))
        pairShortcut.addView(ghostButton("Manage Pairing") { switchTab("devices") })
        c.addView(pairShortcut)

        // Diagnostics & tests (Gate A)
        val diag = card()
        diag.addView(cardTitle("DIAGNOSTICS & TESTS"))
        diag.addView(body("Send a command through the same path speech uses, then read the result here."))
        diag.addView(button("Send Test Command") { promptTestCommand() })
        diag.addView(ghostButton("View Last Command Trace") { showLastTrace() })
        diag.addView(ghostButton("Export Diagnostics") { exportDiagnostics() })
        c.addView(diag)

        // AI Integration Hub
        val aiCard = card()
        aiCard.addView(cardTitle("AI INTEGRATION HUB"))
        aiCard.addView(body("Choose AI Provider, AI Model and API Key. The same encrypted account configuration is shared with SEVT on your PC and in the car."))
        aiCard.addView(button("Open AI Integration Hub") { showAiHub() })
        c.addView(aiCard)

        // Voice Recognition
        val voice = card()
        voice.addView(cardTitle("VOICE RECOGNITION"))
        voice.addView(textRow("Assistant: " + CompanionPrefs.assistantName(this)))
        voice.addView(textRow("Wake phrases: " + CompanionPrefs.wakePhrases(this).joinToString(" · ").ifBlank { "—" }))

        val prefixOpts = listOf(
            "any" to "Hey, Hi or Hello",
            "hey" to "Hey only",
            "hi" to "Hi only",
            "hello" to "Hello only"
        )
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
                }
            }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        voice.addView(body("Greeting prefix"))
        voice.addView(prefixSpinner)

        voice.addView(ghostButton(if (CompanionPrefs.hapticsEnabled(this)) "Haptic Feedback: On" else "Haptic Feedback: Off") {
            CompanionPrefs.setHapticsEnabled(this, !CompanionPrefs.hapticsEnabled(this))
            toast("Haptics: " + if (CompanionPrefs.hapticsEnabled(this)) "Enabled" else "Disabled")
        })
        voice.addView(ghostButton(
            if (CompanionPrefs.standaloneNameEnabled(this)) "Standalone Name Activation: On"
            else "Standalone Name Activation: Off"
        ) {
            CompanionPrefs.setStandaloneNameEnabled(this, !CompanionPrefs.standaloneNameEnabled(this))
            DiagLog.add("WAKE", "Standalone name activation " + if (CompanionPrefs.standaloneNameEnabled(this)) "enabled" else "disabled")
            toast(if (CompanionPrefs.standaloneNameEnabled(this)) "The assistant name alone can activate" else "A greeting prefix is required")
            renderTab()
        })
        voice.addView(body("Off (recommended): a greeting prefix such as “Hey” is required, so ordinary conversation never activates the assistant."))
        voice.addView(body("Activation sounds are disabled; standby recognition is silent."))
        c.addView(voice)

        c.addView(buildSourceCard())
        c.addView(buildAudioInputCard())

        // Recognition Model Card
        c.addView(buildModelCard())

        // Voice Recognition Diagnostics (Live STT & Wake Phrase tests)
        val diagCard = card()
        diagCard.addView(cardTitle("VOICE RECOGNITION DIAGNOSTICS"))
        diagCard.addView(body("Test speech-to-text and wake detection live. Speaks directly to Vosk local recognizer."))

        val sttLabel = label("STT Test: Idle", 12, textColor, false)
        diagSttStatusText = sttLabel
        diagCard.addView(sttLabel)

        diagCard.addView(row(
            button("Start STT Test") { runSttTest() },
            ghostButton("Stop STT Test") { stopSttTest() }
        ))

        val wakeLabel = label("Wake Test: Idle", 12, textColor, false)
        diagWakeStatusText = wakeLabel
        diagCard.addView(wakeLabel)

        diagCard.addView(row(
            button("Start Wake Test") { runWakeTest() },
            ghostButton("Stop Wake Test") { stopWakeTest() }
        ))
        c.addView(diagCard)

        // Diagnostics & Updates
        val tools = card()
        tools.addView(cardTitle("DIAGNOSTICS & UPDATES"))

        val connLabel = label("Connection: Not tested", 11, muted, false)
        connectionStatusText = connLabel
        tools.addView(connLabel)

        val updLabel = label("Updates: Current version v${Config.APP_VERSION}", 11, muted, false)
        updateStatusText = updLabel
        tools.addView(updLabel)

        tools.addView(row(
            ghostButton("Live Terminal") { showTerminal() },
            ghostButton("Mic Self-Test") { testMicrophone() }
        ))
        tools.addView(row(
            ghostButton("Test Connection") { testConnection() },
            ghostButton("Check Updates") { checkUpdatesManual() }
        ))
        tools.addView(ghostButton("About Application") { showAbout() })
        c.addView(tools)

        // Privacy
        val privacy = card()
        privacy.addView(cardTitle("PRIVACY & SECURITY"))
        privacy.addView(ghostButton(if (CompanionPrefs.logTranscripts(this)) "Terminal transcripts: Included" else "Terminal transcripts: Redacted (default)") {
            CompanionPrefs.setLogTranscripts(this, !CompanionPrefs.logTranscripts(this))
            toast("Transcripts: " + if (CompanionPrefs.logTranscripts(this)) "Included" else "Redacted")
        })
        privacy.addView(body("Offline Vosk decoding; ambient audio is never uploaded. Only recognized commands are transmitted. Transcripts are redacted from diagnostics by default."))
        c.addView(privacy)

        return scroll(c)
    }

    private fun buildSourceCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("RECOGNITION SOURCE (IVSA)"))
        val owner = CompanionPrefs.ownerSource(this)
        val ownerAt = CompanionPrefs.ownerAt(this)
        val fresh = owner.isNotBlank() && (System.currentTimeMillis() - ownerAt) < 90000
        val ownerLabel = when {
            !fresh -> "None claimed"
            owner.startsWith("mobile") -> "This phone (Mobile Voice Bridge)"
            else -> "Paired browser / vehicle microphone"
        }
        card.addView(textRow("Authoritative source: $ownerLabel"))
        card.addView(body(
            if (fresh && !owner.startsWith("mobile"))
                "Standby: the paired browser is currently the authoritative recognition source. Push-to-Talk on this phone still works."
            else
                "Both recognition sources stay authorized. Duplicate recognition is correlated so one spoken request executes once and replies once."
        ))
        card.addView(ghostButton("Refresh Source Status") {
            val uid = CompanionPrefs.userId(this)
            if (SessionManager.hasSession(this) && uid.isNotBlank()) {
                Thread {
                    SessionManager.run(this) { t -> SupabaseClient.fetchSettings(t, uid) }
                        .onSuccess { CompanionPrefs.applySettings(this, it) }
                }.start()
            }
            renderTab()
        })
        return card
    }

    private fun buildModelCard(): LinearLayout {
        val card = card()
        card.addView(cardTitle("LOCAL RECOGNITION MODEL"))
        ModelManager.refreshInstalledBytes(this)

        val st = body("")
        modelStatusText = st
        card.addView(st)

        card.addView(row(
            ghostButton(if (ModelManager.isInstalled(this)) "Repair Model" else "Install Model") {
                installModel(ModelManager.isInstalled(this))
            },
            ghostButton("Verify Integrity") {
                val (ok, msg) = ModelManager.verifyInstalled(this)
                DiagLog.add("MODEL", "Integrity check: $msg", if (ok) "INFO" else "WARN")
                modelStatusText?.text = msg
                toast(msg)
            }
        ))
        card.addView(ghostButton("Remove Model") {
            ModelManager.remove(this)
            DiagLog.add("MODEL", "Model removed", "WARN")
            updateModelStatus()
            toast("Model removed")
        })
        card.addView(body("Offline Vosk model (vosk-model-small-en-us-0.15). Approx 41 MB download; runs 100% locally on phone."))
        updateModelStatus()
        return card
    }

    private fun updateModelStatus() {
        val txt = when (ModelManager.state) {
            "downloading" -> "Downloading: ${ModelManager.progress}% (approx 41 MB)"
            "verifying" -> "Verifying SHA-256 integrity…"
            "extracting" -> "Extracting model files…"
            "ready" -> "Installed & Verified · " + String.format(Locale.US, "%.1f MB", ModelManager.installedBytes / 1048576.0)
            "error" -> "Error: " + ModelManager.error
            else -> if (ModelManager.isInstalled(this)) "Installed & Verified" else "Not installed"
        }
        modelStatusText?.text = txt
    }

    private fun installModel(force: Boolean = false) {
        DiagLog.add("MODEL", if (force) "Model repair requested" else "Model installation requested")
        ModelManager.ensure(this, force) { ok, err ->
            DiagLog.add("MODEL", if (ok) "Model installed and verified" else "Model installation failed: $err", if (ok) "INFO" else "ERROR")
            runOnUiThread {
                updateModelStatus()
                if (wizardOverlay != null) renderWizard()
                if (ok) toast("Model ready for recognition") else toast(err.ifBlank { "Model installation failed" })
            }
        }
        updateModelStatus()
    }

    // ---------------- STT & Wake Live Diagnostics ----------------
    private fun runSttTest() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11)
            return
        }
        if (!ModelManager.isInstalled(this)) {
            toast("Install recognition model first.")
            return
        }
        stopSttTest()
        diagSttStatusText?.text = "Listening… Speak now (e.g. 'Hey, Tesla, open GPS')"
        activeSttSession = VoiceDiagnostics.startSttTest(this, 8000, object : VoiceDiagnostics.SttCallback {
            override fun onLevel(level: Float) {
                runOnUiThread {
                    val bars = (level * 20).toInt().coerceIn(1, 20)
                    val meter = "▌".repeat(bars)
                    diagSttStatusText?.text = "Listening [$meter]"
                }
            }
            override fun onPartial(text: String) {
                runOnUiThread { diagSttStatusText?.text = "Partial: \"$text\"" }
            }
            override fun onFinal(text: String) {
                runOnUiThread { diagSttStatusText?.text = "Final: \"$text\"" }
            }
            override fun onComplete(fullText: String) {
                runOnUiThread {
                    diagSttStatusText?.text = if (fullText.isNotBlank()) "STT Result: \"$fullText\"" else "STT completed (no speech detected)"
                    activeSttSession = null
                }
            }
            override fun onError(error: String) {
                runOnUiThread {
                    diagSttStatusText?.text = "STT Error: $error"
                    activeSttSession = null
                }
            }
        })
    }

    private fun stopSttTest() {
        activeSttSession?.stop()
        activeSttSession = null
    }

    private fun runWakeTest() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11)
            return
        }
        if (!ModelManager.isInstalled(this)) {
            toast("Install recognition model first.")
            return
        }
        stopWakeTest()
        val name = CompanionPrefs.assistantName(this)
        val prefix = CompanionPrefs.prefix(this)
        val aliases = CompanionPrefs.aliases(this)
        diagWakeStatusText?.text = "Say: \"Hey, $name\" (listening…)"

        val standalone = CompanionPrefs.standaloneNameEnabled(this)
        activeWakeSession = VoiceDiagnostics.startWakeTest(this, name, prefix, aliases, standalone, 8000, object : VoiceDiagnostics.WakeCallback {
            override fun onLevel(level: Float) {
                runOnUiThread {
                    val bars = (level * 20).toInt().coerceIn(1, 20)
                    val meter = "▌".repeat(bars)
                    diagWakeStatusText?.text = "Wake Test [$meter] Say: \"Hey, $name\""
                }
            }
            override fun onPartial(text: String) {
                runOnUiThread { diagWakeStatusText?.text = "Hearing: \"$text\"" }
            }
            override fun onResult(result: WakeWordMatcher.MatchResult) {
                runOnUiThread {
                    if (result.matched) {
                        diagWakeStatusText?.text = "PASSED: '${result.matchedPhrase}' (${result.method})\nCmd: \"${result.command}\""
                    } else {
                        diagWakeStatusText?.text = "REJECTED: heard \"${result.rawText}\"\nReason: ${result.rejectionReason}"
                    }
                    activeWakeSession = null
                }
            }
            override fun onError(error: String) {
                runOnUiThread {
                    diagWakeStatusText?.text = "Wake Test Error: $error"
                    activeWakeSession = null
                }
            }
        })
    }

    private fun stopWakeTest() {
        activeWakeSession?.stop()
        activeWakeSession = null
    }

    // ---------------- Asynchronous Actions (Preserves Scroll Position!) ----------------
    private fun testConnection() {
        val uid = CompanionPrefs.userId(this)
        if (!SessionManager.hasSession(this) || uid.isBlank()) {
            connectionStatusText?.text = "Connection: Sign in required"
            toast("Sign in first.")
            return
        }
        connectionStatusText?.text = "Connection: Testing bridge…"
        DiagLog.add("SYNC", "Connection test started")
        Thread {
            SessionManager.run(this) { t -> SupabaseClient.fetchSettings(t, uid) }.onSuccess { data ->
                CompanionPrefs.applySettings(this, data)
                val b = data.optJSONObject("voiceBridge")
                val bridgeOk = CompanionPrefs.pairCode(this).isBlank() ||
                    (b != null && b.optString("code") == CompanionPrefs.pairCode(this))
                val deliver = Udcs.canDeliver(this)
                val msg = when {
                    deliver && bridgeOk -> "Connected · Authorized to ${Udcs.target(this)?.name ?: CompanionPrefs.targetName(this)}"
                    deliver -> "Connected · Target authorized"
                    bridgeOk -> "Connected · No authorized target"
                    else -> "Connected · Authorization required"
                }
                DiagLog.add("SYNC", msg)
                runOnUiThread {
                    connectionStatusText?.text = "Connection: $msg"
                    toast(msg)
                }
            }.onFailure { e ->
                DiagLog.add("SYNC", "Connection test failed: ${e.message}", "ERROR")
                runOnUiThread {
                    connectionStatusText?.text = "Connection: Failed (${e.message})"
                    toast("Connection failed")
                }
            }
        }.start()
    }

    private fun checkUpdatesManual() {
        updateStatusText?.text = "Updates: Checking release manifest…"
        CompanionPrefs.setUpdateReminderAt(this, 0L)
        AppUpdater.checkForUpdate(this, object : AppUpdater.CheckCallback {
            override fun onUpdateAvailable(info: AppUpdater.ReleaseInfo) {
                runOnUiThread {
                    updateStatusText?.text = "Updates: New version available: v${info.versionName}"
                    showUpdateAvailableDialog(info)
                }
            }
            override fun onUpToDate(installedVersion: String) {
                runOnUiThread {
                    updateStatusText?.text = "Updates: Up to date (v$installedVersion)"
                    toast("You're running the latest version (v$installedVersion)")
                }
            }
            override fun onError(error: String) {
                runOnUiThread {
                    updateStatusText?.text = "Updates: Check failed ($error)"
                    toast("Update check failed: $error")
                }
            }
        })
    }

    private fun autoCheckUpdates() {
        if (!AppUpdater.reminderAllows(this)) return
        AppUpdater.checkForUpdate(this, object : AppUpdater.CheckCallback {
            override fun onUpdateAvailable(info: AppUpdater.ReleaseInfo) {
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) showUpdateAvailableDialog(info)
                }
            }
            override fun onUpToDate(installedVersion: String) {}
            override fun onError(error: String) {}
        })
    }

    // ---------------- IAUS 2.0 dialogs ----------------
    private var updateDialogVisible = false

    private fun showUpdateAvailableDialog(info: AppUpdater.ReleaseInfo) {
        if (updateDialogVisible || isFinishing || isDestroyed) return
        updateDialogVisible = true
        val installed = AppUpdater.installedInfo(this)
        val dialogView = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(16), dp(20), dp(16))
            setBackgroundColor(panel)
        }
        dialogView.addView(label("SEVT AI Voice Companion", 11, gold, true))
        dialogView.addView(label("New Update Available", 18, textColor, true))
        val sizeMb = if (info.apkSize > 0) String.format(Locale.US, "%.1f MB", info.apkSize / 1048576.0) else "approx. 38 MB"
        val cached = AppUpdater.verifiedCachedApk(this, info)
        val detail = "Installed: v${installed.versionName} (build ${installed.versionCode})\n" +
            "Available: v${info.versionName} (build ${info.versionCode}) · $sizeMb" +
            (if (cached != null) "\n\nA verified download is already stored. Update Now installs it without downloading again." else "")
        dialogView.addView(body(detail).apply { setPadding(0, dp(6), 0, dp(6)) })
        val notes = formatReleaseNotes(info.releaseNotes)
        if (notes.isNotEmpty()) {
            dialogView.addView(label("What's new:", 12, gold, true))
            notes.forEach { line ->
                dialogView.addView(label("• " + line, 12, textColor, false).apply { setPadding(0, dp(2), 0, 0) })
            }
        }
        dialogView.addView(body("Android will ask you to confirm the installation. If Google Play Protect scans the app, allow it to finish. If this installed version still offers the same update, use the manual APK from SEVT Downloads once.").apply {
            setTextColor(muted)
            textSize = 11f
            setPadding(0, dp(4), 0, dp(8))
        })
        val alertDialog = AlertDialog.Builder(this).setView(dialogView).setCancelable(true).create()
        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
            setPadding(0, dp(8), 0, 0)
        }
        val laterBtn = ghostButton("Later") {
            AppUpdater.setReminderLater(this)
            alertDialog.dismiss()
        }
        val updateBtn = button(if (cached != null) "Install Downloaded Update" else "Update Now") {
            alertDialog.dismiss()
            startUpdateDownload(info)
        }
        btnRow.addView(laterBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { rightMargin = dp(6) })
        btnRow.addView(updateBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        dialogView.addView(btnRow)
        alertDialog.setOnDismissListener { updateDialogVisible = false }
        alertDialog.show()
    }

    private fun startUpdateDownload(info: AppUpdater.ReleaseInfo) {
        val progressView = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(16), dp(20), dp(16))
            setBackgroundColor(panel)
        }
        progressView.addView(label("Updating SEVT AI Voice Companion", 15, textColor, true))
        val statusText = body("Preparing update…").apply { setPadding(0, dp(6), 0, dp(6)) }
        progressView.addView(statusText)
        val pb = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = true
            max = 100
            progress = 0
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(8)).apply { bottomMargin = dp(10) }
        }
        progressView.addView(pb)
        val dialog = AlertDialog.Builder(this).setView(progressView).setCancelable(false).create()
        dialog.show()

        AppUpdater.downloadAndVerify(this, info, object : AppUpdater.DownloadCallback {
            override fun onReusingCached() {
                runOnUiThread {
                    pb.isIndeterminate = true
                    statusText.text = "Using downloaded update — verifying package…"
                }
            }
            override fun onProgress(bytesDownloaded: Long, totalBytes: Long, percent: Int) {
                runOnUiThread {
                    pb.isIndeterminate = false
                    pb.progress = percent
                    val dlMb = String.format(Locale.US, "%.1f", bytesDownloaded / 1048576.0)
                    val totMb = String.format(Locale.US, "%.1f", totalBytes / 1048576.0)
                    statusText.text = "Downloading v${info.versionName}: $dlMb / $totMb MB ($percent%)"
                }
            }
            override fun onVerifying() {
                runOnUiThread {
                    pb.isIndeterminate = true
                    statusText.text = "Verifying package integrity and signature…"
                }
            }
            override fun onReadyToInstall(apkFile: File) {
                runOnUiThread {
                    statusText.text = "Opening the Android installer…"
                    val res = AppUpdater.installUpdate(this@MainActivity, apkFile)
                    dialog.dismiss()
                    if (res.isSuccess) {
                        UpdateNotifier.show(this@MainActivity, "Confirm SEVT update", "Android is asking you to confirm the installation.")
                        toast("Android will now ask you to confirm the installation")
                    } else {
                        showInstallationProblem("Could not start the installer: " + (res.exceptionOrNull()?.message ?: "unknown error"), apkFile)
                    }
                }
            }
            override fun onError(error: String) {
                runOnUiThread {
                    dialog.dismiss()
                    showInstallationProblem("Update failed: $error", null)
                }
            }
        })
    }

    private fun showInstallationProblem(message: String, apkFile: File?) {
        val v = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(16), dp(20), dp(16))
            setBackgroundColor(panel)
        }
        v.addView(label("Update not completed", 17, textColor, true))
        v.addView(body(message + "\n\nA verified download is kept, so retrying does not download it again.").apply { setPadding(0, dp(8), 0, dp(10)) })
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.END }
        val dlg = AlertDialog.Builder(this).setView(v).setCancelable(true).create()
        row.addView(ghostButton("Later") { dlg.dismiss() }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { rightMargin = dp(6) })
        if (apkFile != null && apkFile.exists()) {
            row.addView(button("Retry Installation") {
                dlg.dismiss()
                val res = AppUpdater.installUpdate(this, apkFile)
                toast(if (res.isSuccess) "Android will ask you to confirm the installation" else "Installation could not start: " + (res.exceptionOrNull()?.message ?: ""))
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        } else {
            row.addView(button("Check Again") { dlg.dismiss(); checkUpdatesManual() }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        v.addView(row)
        dlg.show()
    }

    private fun checkPostUpdate() {
        val installed = AppUpdater.installedInfo(this)
        CompanionPrefs.setLastKnownVersionCode(this, installed.versionCode)
        val r = AppUpdater.reconcileOnLaunch(this) ?: run {
            if (CompanionPrefs.pendingRelaunch(this)) {
                CompanionPrefs.setPendingRelaunch(this, false)
                CompanionPrefs.setAutoRelaunchBlocked(this, false)
            }
            return
        }
        when (r.kind) {
            "success" -> {
                CompanionPrefs.setPendingRelaunch(this, false)
                val blocked = CompanionPrefs.autoRelaunchBlocked(this)
                CompanionPrefs.setAutoRelaunchBlocked(this, false)
                showPostUpdateDialog(r.versionName, r.versionCode, blocked)
            }
            "pending" -> showPendingInstallDialog(r)
        }
    }

    private fun showPendingInstallDialog(r: AppUpdater.ReconcileResult) {
        val v = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(18), dp(22), dp(18))
            setBackgroundColor(panel)
        }
        v.addView(label("SEVT AI Voice Companion", 11, gold, true))
        v.addView(label("Update not installed", 18, textColor, true))
        v.addView(body("Android has not applied v${r.versionName} yet. This usually means the installer confirmation was cancelled or the security check was interrupted. The verified download is kept.").apply {
            setPadding(0, dp(8), 0, dp(8))
        })
        v.addView(body("If Android keeps blocking the installer, install the official APK once from SEVT Downloads. The new updater takes effect after that installation.").apply {
            setTextColor(muted); textSize = 11f; setPadding(0, dp(2), 0, dp(10))
        })
        val dlg = AlertDialog.Builder(this).setView(v).setCancelable(true).create()
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.END }
        row.addView(ghostButton("Later") { dlg.dismiss() }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { rightMargin = dp(6) })
        val apk = r.apkPath?.let { File(it) }
        if (apk != null && apk.exists()) {
            row.addView(button("Retry Installation") {
                dlg.dismiss()
                val res = AppUpdater.installUpdate(this, apk)
                toast(if (res.isSuccess) "Android will ask you to confirm the installation" else "Installation could not start: " + (res.exceptionOrNull()?.message ?: ""))
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        } else {
            row.addView(button("Download Again") { dlg.dismiss(); checkUpdatesManual() }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        v.addView(row)
        dlg.show()
    }

    private fun showPostUpdateDialog(versionName: String, versionCode: Int, relaunchBlocked: Boolean = false) {
        val v = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(18), dp(22), dp(18))
            setBackgroundColor(panel)
        }
        v.addView(label("SEVT AI Voice Companion", 11, gold, true))
        v.addView(label("Successfully Updated", 18, green, true))
        v.addView(body("SEVT AI Voice Companion is now running v$versionName (build $versionCode)." +
            (if (relaunchBlocked) "\n\nAndroid required this app to be opened manually after the update." else "") +
            "\n\nYour account session, device authorizations, local Vosk model and assistant settings are kept in place.").apply {
            setPadding(0, dp(8), 0, dp(12))
        })
        val dialog = AlertDialog.Builder(this).setView(v).setCancelable(true).create()
        v.addView(button("Done") { dialog.dismiss() })
        dialog.show()
    }

    private fun showAbout() {
        AlertDialog.Builder(this)
            .setTitle("SEVT AI Voice Companion")
            .setMessage("Version ${Config.APP_VERSION} (${Config.APP_BUILD})\nPackage com.sinistero.sevt.voicecompanion\n\nOfficial SEVT companion with offline Vosk recognition, dual-action mic control, integrated self-updater, and target-isolated bridge.")
            .setPositiveButton("Close", null)
            .show()
    }

    private fun testMicrophone() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11)
            return
        }
        toast("Testing microphone for 2 seconds…")
        Thread {
            val rate = 16000
            val min = android.media.AudioRecord.getMinBufferSize(rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT)
            val rec = android.media.AudioRecord(android.media.MediaRecorder.AudioSource.MIC, rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT, maxOf(min * 2, 6400))
            try {
                rec.startRecording()
                val buf = ShortArray(1600)
                val end = System.currentTimeMillis() + 2000
                var peak = 0.0
                var frames = 0
                while (System.currentTimeMillis() < end) {
                    val n = rec.read(buf, 0, buf.size)
                    if (n <= 0) continue
                    for (i in 0 until n) peak = maxOf(peak, Math.abs(buf[i] / 32768.0))
                    frames += n
                }
                DiagLog.add("MIC", "Microphone test frames=$frames peak=${"%.3f".format(peak)}")
                runOnUiThread {
                    toast(if (peak > 0.01) "Microphone captured audio (peak ${"%.3f".format(peak)})" else "Microphone opened but audio was low")
                }
            } catch (e: Exception) {
                DiagLog.add("MIC", "Microphone test failed: ${e.message}", "ERROR")
                runOnUiThread { toast("Microphone test failed: ${e.message}") }
            } finally {
                try { rec.stop() } catch (e: Exception) {}
                rec.release()
            }
        }.start()
    }

    private fun tick() {
        updateHeader()
        updateModelStatus()
        if (tab == "home") {
            updateHomeCommand()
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
                VoiceService.visualState in listOf("processing", "initializing", "success") -> VoiceService.visualState
                continuous || running -> "listening"
                else -> "disabled"
            }
            wave?.active = VoiceService.listening || ptt
            wave?.level = VoiceService.level

            st.text = when {
                VoiceService.error.isNotBlank() && !running -> "Error: " + VoiceService.error
                ptt -> "Push-to-Talk active — release to send"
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
        val userShort = if (signed) CompanionPrefs.email(this).substringBefore("@") else "Signed out"
        headerUser.text = if (signed) "● $userShort" else "● Signed out"
        headerUser.setTextColor(if (signed) green else muted)

        val target = Udcs.target(this)
        headerPair.text = "● " + Udcs.statusLabel(this)
        headerPair.setTextColor(
            when {
                !signed -> muted
                target != null && target.authorized && target.online -> green
                target != null && target.authorized -> gold
                target != null -> red
                else -> muted
            }
        )

        headerListen.text = when {
            VoiceService.pttActive -> "● PTT"
            VoiceService.listening || VoiceService.continuous -> "● Listening"
            VoiceService.running -> "● Starting"
            else -> "● Stopped"
        }
        headerListen.setTextColor(if (VoiceService.running) gold else muted)
    }

    // ---------------- First-Launch Setup Wizard ----------------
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
        c.addView(label("SEVT", 12, gold, true))
        c.addView(label("AI Voice Companion", 24, textColor, true))
        c.addView(body("Step ${wizardStep + 1} of 5").apply { setPadding(0, 0, 0, dp(10)) })

        when (wizardStep) {
            0 -> {
                c.addView(label("Welcome to SEVT Voice", 18, textColor, true))
                c.addView(body("Connect your Tesla or Desktop SEVT browser session with hands-free voice control powered by local offline speech recognition.\n\nYour account credentials are securely handled and never shared.").apply {
                    setPadding(0, dp(6), 0, dp(12))
                })
            }
            1 -> {
                c.addView(buildAuthCard())
            }
            2 -> {
                c.addView(buildPairCard())
            }
            3 -> {
                c.addView(label("Permissions & Model", 18, textColor, true))
                val micGranted = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                c.addView(textRow("Microphone permission: " + if (micGranted) "● Granted" else "Required"))
                if (!micGranted) {
                    c.addView(ghostButton("Grant Microphone Permission") {
                        requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 11)
                    })
                }

                val modelOk = ModelManager.isInstalled(this)
                c.addView(textRow("Recognition model: " + if (modelOk) "● Installed & Verified" else "Required"))
                if (!modelOk) {
                    c.addView(button("Install Vosk Model (~41 MB)") {
                        installModel(false)
                    })
                }
            }
            else -> {
                c.addView(label("Test Voice Recognition", 18, textColor, true))
                val name = CompanionPrefs.assistantName(this)
                c.addView(body("Say \"Hey, $name\" or hold Push-to-Talk to speak a command.").apply {
                    setPadding(0, dp(4), 0, dp(10))
                })

                val liveStt = label("Voice test ready. Tap Start Listening.", 12, textColor, false)
                c.addView(liveStt)
                c.addView(button("Start Continuous Listening") {
                    if (prerequisitesOk()) {
                        startServiceAction(VoiceService.ACTION_START)
                        liveStt.text = "Listening for 'Hey, $name'…"
                    }
                })
            }
        }

        val next = button(if (wizardStep == 4) "Finish Setup" else "Continue") {
            if (wizardStep == 4) {
                CompanionPrefs.setSetupDone(this, true)
                dismissWizard()
                return@button
            }
            if (wizardStep == 1 && CompanionPrefs.userId(this).isBlank()) {
                toast("Please sign in before continuing.")
                return@button
            }
            if (wizardStep == 2 && Udcs.target(this) == null && CompanionPrefs.pairCode(this).isBlank()) {
                toast("Select an authorized target or enter a legacy pairing code.")
                return@button
            }
            if (wizardStep == 3 && !ModelManager.isInstalled(this)) {
                toast("Please install the recognition model before continuing.")
                return@button
            }
            wizardStep++
            renderWizard()
        }
        c.addView(next.apply { (layoutParams as? ViewGroup.MarginLayoutParams)?.topMargin = dp(14) })
        c.addView(ghostButton("Skip Setup") {
            CompanionPrefs.setSetupDone(this, true)
            dismissWizard()
        })
        overlay.addView(scroll(c), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }

    private fun dismissWizard() {
        val o = wizardOverlay ?: return
        (o.parent as? ViewGroup)?.removeView(o)
        wizardOverlay = null
        renderTab()
    }

    // ---------------- Live Diagnostic Terminal ----------------
    private fun showTerminal() {
        if (terminalOverlay != null) {
            refreshTerminal()
            return
        }
        val overlay = FrameLayout(this).apply { setBackgroundColor(dark) }
        terminalOverlay = overlay

        val c = column().apply {
            // Guarantee bottom controls never overlap Android navigation bar!
            setPadding(dp(14), dp(12), dp(14), maxOf(systemNavInsetBottom + dp(14), dp(24)))
        }

        c.addView(label("Live Diagnostic Terminal", 18, textColor, true))
        c.addView(body("Real runtime event stream. Sensitive credentials and raw ambient audio are never logged."))

        val cats = listOf("ALL", "AUTH", "PAIR", "VOICE", "MIC", "WAKE", "PTT", "BRIDGE", "ACK", "MODEL", "SYNC", "SYSTEM", "UPDATE")
        val sevs = listOf("ALL", "INFO", "WARN", "ERROR")

        val cat = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, cats)
            setBackgroundColor(panel2)
        }
        val sev = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, sevs)
            setBackgroundColor(panel2)
        }
        cat.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: View?, pos: Int, id: Long) {
                terminalFilterCat = cats[pos]
                refreshTerminal()
            }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        sev.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: View?, pos: Int, id: Long) {
                terminalFilterSev = sevs[pos]
                refreshTerminal()
            }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        c.addView(row(cat, sev))

        val search = EditText(this).apply {
            hint = "Search diagnostic events…"
            setTextColor(textColor)
            setHintTextColor(muted)
            background = rounded(panel2, 10f, line)
            setPadding(dp(10), dp(8), dp(10), dp(8))
            setSingleLine(true)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(6)
            }
        }
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, d: Int) {}
            override fun onTextChanged(s: CharSequence?, a: Int, b: Int, d: Int) {
                terminalSearch = s?.toString().orEmpty()
                refreshTerminal()
            }
            override fun afterTextChanged(s: Editable?) {}
        })
        c.addView(search)

        val log = label("", 10, Color.rgb(205, 214, 224), false).apply {
            typeface = android.graphics.Typeface.MONOSPACE
            setTextIsSelectable(true)
            setPadding(dp(8), dp(8), dp(8), dp(8))
            background = rounded(Color.rgb(5, 8, 11), 10f, line)
        }
        terminalLog = log

        val sv = ScrollView(this).apply {
            addView(log)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f).apply {
                bottomMargin = dp(8)
            }
        }
        c.addView(sv)

        val pauseBtn = ghostButton(if (terminalAutoScroll) "Pause Scroll" else "Resume Scroll") {
            terminalAutoScroll = !terminalAutoScroll
            terminalPauseBtn?.text = if (terminalAutoScroll) "Pause Scroll" else "Resume Scroll"
            refreshTerminal()
        }
        terminalPauseBtn = pauseBtn

        c.addView(row(pauseBtn, ghostButton("Clear Logs") {
            DiagLog.clear()
            refreshTerminal()
        }))
        c.addView(row(
            ghostButton("Copy Logs") {
                copyText(DiagLog.exportTxt(currentEvents()))
                toast("Sanitized logs copied")
            },
            ghostButton("Export TXT") {
                shareText(DiagLog.exportTxt(currentEvents()), "text/plain", "sevt-diagnostics.txt")
            }
        ))
        c.addView(row(
            ghostButton("Export JSON") {
                shareText(DiagLog.exportJson(currentEvents()), "application/json", "sevt-diagnostics.json")
            },
            button("Close") { closeTerminal() }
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
        val events = currentEvents()
        log.text = if (events.isEmpty()) "No events match current filter." else events.joinToString("\n") { DiagLog.format(it) }
        if (terminalAutoScroll && !terminalPaused) {
            (log.parent as? ScrollView)?.post {
                (log.parent as? ScrollView)?.fullScroll(View.FOCUS_DOWN)
            }
        }
    }

    private fun closeTerminal() {
        val o = terminalOverlay ?: return
        (o.parent as? ViewGroup)?.removeView(o)
        terminalOverlay = null
        terminalLog = null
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

    // ---------------- AI Integration Hub (Android UAIH) ----------------
    private data class AiProv(val id: String, val name: String, val models: List<String>, val catalog: Boolean)

    private var aiProviders: List<AiProv> = listOf(
        AiProv("openai", "OpenAI", listOf("gpt-4o", "gpt-4o-mini", "gpt-4.1", "o3-mini"), false),
        AiProv("anthropic", "Anthropic", listOf("claude-sonnet-4-20250514", "claude-3-7-sonnet-latest", "claude-3-5-haiku-latest"), false),
        AiProv("deepseek", "DeepSeek", listOf("deepseek-chat", "deepseek-reasoner"), false),
        AiProv("gemini", "Google Gemini", listOf("gemini-2.5-pro", "gemini-2.5-flash"), false),
        AiProv("openrouter", "OpenRouter", listOf("openai/gpt-4o", "anthropic/claude-sonnet-4"), false),
        AiProv("together", "Together AI", emptyList(), false),
        AiProv("fireworks", "Fireworks AI", emptyList(), false),
        AiProv("cerebras", "Cerebras", listOf("llama-3.3-70b"), false),
        AiProv("venice", "Venice.ai", listOf("venice-uncensored"), false),
        AiProv("abliteration", "Abliteration.ai", emptyList(), false),
        AiProv("ollama", "Ollama (this or another PC)", emptyList(), false),
        AiProv("lmstudio", "LM Studio (this or another PC)", emptyList(), false),
        AiProv("custom", "Custom Provider", emptyList(), false)
    )
    private var aiProviderId = "openai"
    private var aiModel = ""
    private var aiModels: List<String> = emptyList()
    private var aiConfigs: JSONArray = JSONArray()
    private var aiOverlay: FrameLayout? = null
    private var aiStatus: TextView? = null
    private var aiBalanceText: TextView? = null
    private var aiKeyField: EditText? = null
    private var aiBaseField: EditText? = null
    private var aiBaseWrap: LinearLayout? = null
    private var aiProviderBtn: Button? = null
    private var aiModelBtn: Button? = null
    private var aiSavedHost: LinearLayout? = null
    private var aiBusy = false

    private fun aiProvEntry(id: String): AiProv? = aiProviders.firstOrNull { it.id == id }

    private fun showAiHub() {
        if (aiOverlay != null) return
        val overlay = FrameLayout(this).apply { setBackgroundColor(dark) }
        aiOverlay = overlay
        val c = column()

        val head = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        head.addView(label("AI Integration Hub", 20, textColor, true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val close = label("✕", 20, muted, false).apply {
            setPadding(dp(12), dp(6), dp(2), dp(6))
            setOnClickListener { closeAiHub() }
        }
        head.addView(close)
        c.addView(head)
        c.addView(body("Connect your preferred AI. The same encrypted account configuration is used on SEVT in the car and on your PC.").apply {
            setPadding(0, dp(2), 0, dp(12))
        })

        c.addView(label("AI Provider", 12, muted, false))
        aiProviderBtn = button("OpenAI") { openAiProviderPicker() }
        c.addView(aiProviderBtn)

        c.addView(label("AI Model", 12, muted, false).apply { setPadding(0, dp(10), 0, 0) })
        aiModelBtn = button("Select a model") { openAiModelPicker() }
        c.addView(aiModelBtn)

        c.addView(label("API Key", 12, muted, false).apply { setPadding(0, dp(10), 0, 0) })
        val (keyWrap, keyEt) = inputWithClear("Stored encrypted on your SEVT account", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD, true)
        aiKeyField = keyEt
        keyEt.setOnFocusChangeListener { _, has -> if (!has && keyEt.text.toString().trim().isNotEmpty()) discoverAiModels() }
        c.addView(keyWrap)

        val baseWrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
        }
        baseWrap.addView(label("Server address", 12, muted, false).apply { setPadding(0, dp(6), 0, 0) })
        val (baseOuter, baseEt) = inputWithClear("https://ai-host.example.com", InputType.TYPE_TEXT_VARIATION_URI, false)
        aiBaseField = baseEt
        baseWrap.addView(baseOuter)
        baseWrap.addView(body("Private servers must be reachable through an approved secure tunnel. Plain LAN addresses are refused by the gateway."))
        aiBaseWrap = baseWrap
        c.addView(baseWrap)

        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(8), 0, 0) }
        actions.addView(button("Test Connection") { testAiHub(false) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { rightMargin = dp(6) })
        actions.addView(button("Save & Activate") { testAiHub(true) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        c.addView(actions)

        aiStatus = label("", 12, muted, false).apply { setPadding(0, dp(10), 0, 0) }
        c.addView(aiStatus)
        aiBalanceText = label("", 12, gold, false).apply { setPadding(0, dp(6), 0, 0) }
        c.addView(aiBalanceText)

        c.addView(label("SAVED ACCOUNTS", 11, gold, true).apply { setPadding(0, dp(16), 0, dp(4)) })
        aiSavedHost = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        c.addView(aiSavedHost)

        c.addView(ghostButton("Close") { closeAiHub() }.apply { (layoutParams as? ViewGroup.MarginLayoutParams)?.topMargin = dp(14) })

        overlay.addView(scroll(c), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val parent = root.parent as? ViewGroup
        if (parent != null) parent.addView(overlay, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        else root.addView(overlay)

        applyAiProvider(aiProviderId)
        loadAiHub()
    }

    private fun closeAiHub() {
        val o = aiOverlay ?: return
        (o.parent as? ViewGroup)?.removeView(o)
        aiOverlay = null
        aiKeyField = null
        aiBaseField = null
        aiStatus = null
        aiBalanceText = null
        aiSavedHost = null
        renderTab()
    }

    private fun aiSetStatus(text: String, color: Int = muted) {
        aiStatus?.text = text
        aiStatus?.setTextColor(color)
    }

    private fun applyAiProvider(id: String, keepModel: Boolean = false) {
        aiProviderId = id
        val p = aiProvEntry(id) ?: return
        aiProviderBtn?.text = p.name
        aiModels = p.models
        if (!keepModel) aiModel = p.models.firstOrNull() ?: ""
        else if (aiModel.isNotBlank() && p.models.isNotEmpty() && !p.models.contains(aiModel)) aiModel = p.models.first()
        aiModelBtn?.text = when {
            aiModel.isNotBlank() -> aiModel
            id == "ollama" || id == "lmstudio" -> "Discover from server"
            else -> "Select a model"
        }
        aiBaseWrap?.visibility = if (id == "custom" || id == "ollama" || id == "lmstudio") View.VISIBLE else View.GONE
    }

    private fun openAiProviderPicker() {
        val names = aiProviders.map { it.name }.toTypedArray()
        val idx = aiProviders.indexOfFirst { it.id == aiProviderId }.coerceAtLeast(0)
        AlertDialog.Builder(this)
            .setTitle("AI Provider")
            .setSingleChoiceItems(names, idx) { d, which ->
                applyAiProvider(aiProviders[which].id)
                d.dismiss()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun openAiModelPicker() {
        if (aiModels.isEmpty()) {
            manualAiModel()
            return
        }
        val items = (aiModels + "Enter model manually…").toTypedArray()
        val idx = aiModels.indexOf(aiModel).coerceAtLeast(0)
        AlertDialog.Builder(this)
            .setTitle("AI Model")
            .setSingleChoiceItems(items, idx) { d, which ->
                d.dismiss()
                if (which >= aiModels.size) { manualAiModel(); return@setSingleChoiceItems }
                aiModel = aiModels[which]
                aiModelBtn?.text = aiModel
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun manualAiModel() {
        val input = EditText(this).apply {
            hint = "Exact model ID"
            setSingleLine(true)
            setText(aiModel)
        }
        AlertDialog.Builder(this)
            .setTitle("Model ID")
            .setView(input)
            .setPositiveButton("Use") { _, _ ->
                val v = input.text.toString().trim()
                if (v.isNotEmpty()) {
                    aiModel = v
                    aiModelBtn?.text = v
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun aiSavedIdFor(provider: String): String {
        var fallback = ""
        for (i in 0 until aiConfigs.length()) {
            val o = aiConfigs.optJSONObject(i) ?: continue
            if (o.optString("provider") != provider) continue
            if (o.optBoolean("active", false)) return o.optString("id")
            if (fallback.isEmpty()) fallback = o.optString("id")
        }
        return fallback
    }

    private fun aiRequest(action: String, extra: JSONObject = JSONObject()): Result<JSONObject> =
        SessionManager.run(this) { t -> SupabaseClient.hub(t, action, extra) }

    private fun loadAiHub() {
        aiSetStatus("Loading your AI configuration…")
        Thread {
            val cat = aiRequest("catalog")
            cat.onSuccess { o ->
                val arr = o.optJSONArray("providers") ?: JSONArray()
                val list = mutableListOf<AiProv>()
                for (i in 0 until arr.length()) {
                    val p = arr.optJSONObject(i) ?: continue
                    val models = mutableListOf<String>()
                    val m = p.optJSONArray("models") ?: JSONArray()
                    for (j in 0 until m.length()) models.add(m.optString(j))
                    list.add(AiProv(p.optString("id"), p.optString("name", p.optString("id")), models, p.optBoolean("catalog", false)))
                }
                if (list.isNotEmpty()) aiProviders = list
            }
            val res = aiRequest("list")
            runOnUiThread {
                applyAiProvider(aiProviderId, keepModel = true)
                res.onSuccess { o ->
                    aiConfigs = o.optJSONArray("configs") ?: JSONArray()
                    var active: JSONObject? = null
                    for (i in 0 until aiConfigs.length()) {
                        val c = aiConfigs.optJSONObject(i) ?: continue
                        if (c.optBoolean("active", false)) active = c
                    }
                    if (active != null) {
                        applyAiProvider(active.optString("provider"), keepModel = true)
                        aiModel = active.optString("model")
                        aiModelBtn?.text = aiModel
                        aiSetStatus("Active: " + active.optString("name") + " · " + aiModel, green)
                    } else {
                        aiSetStatus("No active configuration yet. Choose a provider and test it.", muted)
                    }
                    renderAiSaved()
                }.onFailure { e ->
                    aiSetStatus(SessionManager.friendly(e), red)
                }
            }
        }.start()
    }

    private fun renderAiSaved() {
        val host = aiSavedHost ?: return
        host.removeAllViews()
        if (aiConfigs.length() == 0) {
            host.addView(body("No saved accounts yet."))
            return
        }
        for (i in 0 until aiConfigs.length()) {
            val c = aiConfigs.optJSONObject(i) ?: continue
            val id = c.optString("id")
            val name = c.optString("name", "AI configuration")
            val model = c.optString("model")
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(4), 0, dp(4))
            }
            row.addView(label(name + " · " + model + (if (c.optBoolean("active", false)) "  (active)" else ""), 12, textColor, false), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            row.addView(ghostButton("Use") {
                Thread {
                    aiRequest("activate", JSONObject().put("id", id)).onSuccess {
                        runOnUiThread {
                            aiSetStatus("Activated: $name · $model", green)
                            loadAiHub()
                        }
                    }.onFailure { e -> runOnUiThread { aiSetStatus(SessionManager.friendly(e), red) } }
                }.start()
            })
            row.addView(ghostButton("Delete") {
                AlertDialog.Builder(this).setTitle("Delete configuration?")
                    .setMessage("Its encrypted key is deleted too.")
                    .setPositiveButton("Delete") { _, _ ->
                        Thread {
                            aiRequest("delete", JSONObject().put("id", id)).onSuccess { runOnUiThread { loadAiHub() } }
                        }.start()
                    }
                    .setNegativeButton("Cancel", null)
                    .show()
            })
            host.addView(row)
        }
    }

    private fun aiDraft(): JSONObject {
        val b = JSONObject().put("provider", aiProviderId)
        if (aiModel.isNotBlank()) b.put("model", aiModel)
        aiKeyField?.text?.toString()?.trim()?.takeIf { it.isNotEmpty() }?.let { b.put("apiKey", it) }
        aiBaseField?.text?.toString()?.trim()?.takeIf { it.isNotEmpty() }?.let { b.put("baseUrl", it) }
        if (aiProviderId == "custom") b.put("protocol", "openai")
        val saved = aiSavedIdFor(aiProviderId)
        if (saved.isNotBlank()) b.put("id", saved)
        return b
    }

    private fun discoverAiModels() {
        if (aiBusy) return
        aiBusy = true
        aiSetStatus("Discovering models for this account…")
        val draft = aiDraft()
        Thread {
            aiRequest("discover_draft", draft).onSuccess { o ->
                val arr = o.optJSONArray("models") ?: JSONArray()
                val ids = mutableListOf<String>()
                for (i in 0 until arr.length()) {
                    val m = arr.optJSONObject(i) ?: continue
                    val id = m.optString("id")
                    if (id.isNotBlank()) ids.add(id)
                }
                runOnUiThread {
                    aiBusy = false
                    if (ids.isEmpty()) {
                        aiSetStatus("No models were returned for this account.", red)
                    } else {
                        aiModels = ids
                        if (aiModel.isBlank() || !ids.contains(aiModel)) aiModel = ids[0]
                        aiModelBtn?.text = aiModel
                        aiSetStatus(ids.size.toString() + " models available. Select one, then Test Connection.", green)
                    }
                }
            }.onFailure { e ->
                runOnUiThread {
                    aiBusy = false
                    aiSetStatus("Models could not be discovered: " + SessionManager.friendly(e), red)
                }
            }
        }.start()
    }

    private fun testAiHub(saveAfter: Boolean) {
        if (aiBusy) return
        if (aiModel.isBlank()) { aiSetStatus("Choose or enter a model first.", red); return }
        aiBusy = true
        aiSetStatus("Testing the selected model…")
        val keyNow = aiKeyField?.text?.toString()?.trim().orEmpty()
        val baseNow = aiBaseField?.text?.toString()?.trim().orEmpty()
        val draft = aiDraft()
        Thread {
            aiRequest("test_draft", draft).onSuccess { o ->
                val res = o.optJSONObject("result")
                val ms = res?.optLong("latencyMs", 0) ?: 0
                runOnUiThread {
                    aiSetStatus("Connected. The model returned a valid response in " + ms + " ms.", green)
                    aiKeyField?.setText("")
                    o.optJSONObject("balance")?.let { showAiBalance(JSONObject().put("balance", it)) }
                }
                val savedId = aiSavedIdFor(aiProviderId)
                if (!saveAfter) {
                    if (savedId.isNotBlank()) {
                        aiRequest("balance", JSONObject().put("id", savedId)).onSuccess { b -> runOnUiThread { showAiBalance(b) } }
                    }
                    runOnUiThread { aiBusy = false }
                    return@onSuccess
                }
                val payload = JSONObject().put("provider", aiProviderId)
                    .put("name", aiProvEntry(aiProviderId)?.name ?: aiProviderId)
                    .put("model", aiModel)
                if (baseNow.isNotEmpty()) payload.put("baseUrl", baseNow)
                if (aiProviderId == "custom") payload.put("protocol", "openai")
                if (keyNow.isNotEmpty()) payload.put("apiKey", keyNow)
                if (savedId.isNotBlank()) payload.put("id", savedId)
                aiRequest("save", payload).onSuccess { sr ->
                    val id = sr.optString("id")
                    aiRequest("activate", JSONObject().put("id", id)).onSuccess {
                        runOnUiThread {
                            aiBusy = false
                            aiSetStatus("Connected, saved and activated for every SEVT device.", green)
                            loadAiHub()
                        }
                    }.onFailure { e ->
                        runOnUiThread { aiBusy = false; aiSetStatus("Saved, but activation failed: " + SessionManager.friendly(e), red) }
                    }
                    aiRequest("balance", JSONObject().put("id", id)).onSuccess { b -> runOnUiThread { showAiBalance(b) } }
                }.onFailure { e ->
                    runOnUiThread { aiBusy = false; aiSetStatus("Save failed: " + SessionManager.friendly(e), red) }
                }
            }.onFailure { e ->
                runOnUiThread {
                    aiBusy = false
                    aiSetStatus("Connection failed: " + SessionManager.friendly(e) + ". Your saved configuration was not changed.", red)
                }
            }
        }.start()
    }

    private fun showAiBalance(o: JSONObject) {
        val b = o.optJSONObject("balance")
        val el = aiBalanceText ?: return
        if (b != null) {
            el.text = b.optString("amount") + " " + b.optString("currency") + " remaining · " + b.optString("source", "provider")
            el.setTextColor(gold)
        } else {
            el.text = o.optString("reason", "Balance unavailable through this API")
            el.setTextColor(muted)
        }
    }

    /** Release notes arrive as a JSON array from the manifest. Show them as a
     *  readable list instead of raw brackets and quotes. */
    private fun formatReleaseNotes(raw: String): List<String> {
        val text = raw.trim()
        if (text.isEmpty()) return emptyList()
        if (text.startsWith("[")) {
            try {
                val arr = org.json.JSONArray(text)
                val out = ArrayList<String>()
                for (i in 0 until arr.length()) {
                    val v = arr.optString(i, "").trim()
                    if (v.isNotEmpty()) out.add(v)
                }
                return out
            } catch (e: Exception) {
                // Fall through to the plain-text heuristic.
            }
        }
        return text.split(System.lineSeparator()).map { it.trim().trim('"', ',', '[', ']') }.filter { it.isNotEmpty() }
    }

    private fun promptTestCommand() {
        val input = EditText(this).apply {
            setText("open GPS")
            setSingleLine(true)
        }
        AlertDialog.Builder(this)
            .setTitle("Test command")
            .setMessage("Sent exactly like a recognised command: same target, same authentication, same submission path.")
            .setView(input)
            .setPositiveButton("Send") { _, _ ->
                val text = input.text.toString().trim()
                if (text.isEmpty()) return@setPositiveButton
                val i = Intent(this, VoiceService::class.java)
                    .setAction(VoiceService.ACTION_TEST_COMMAND)
                    .putExtra(VoiceService.EXTRA_COMMAND, text)
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(i) else startService(i)
                DiagLog.add("TEST", "Diagnostic command requested")
                switchTab("activity")
                toast("Check Activity for delivery and execution status")
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showLastTrace() {
        val entries = CompanionPrefs.activity(this)
        val text = if (entries.isEmpty()) "No command activity yet."
        else entries.take(6).joinToString(System.lineSeparator() + System.lineSeparator()) { e ->
            val ts = SimpleDateFormat("dd MMM HH:mm:ss", Locale.getDefault()).format(Date(e.optLong("at", 0)))
            ts + " · " + e.optString("status", "?") + System.lineSeparator() + e.optString("command", "—") +
                System.lineSeparator() + "→ " + e.optString("target", "—") + " (" + e.optString("source", "—") + ")"
        }
        AlertDialog.Builder(this).setTitle("Last command trace").setMessage(text).setPositiveButton("Close", null).show()
    }

    private fun exportDiagnostics() {
        val entries = CompanionPrefs.activity(this)
        val sb = StringBuilder()
        sb.append("SEVT Voice Companion diagnostics").append(System.lineSeparator())
        val installed = AppUpdater.installedInfo(this)
        sb.append("App ").append(installed.versionName).append(" (").append(installed.versionCode).append(")").append(System.lineSeparator())
        sb.append("Signed in: ").append(CompanionPrefs.userId(this).isNotBlank()).append(System.lineSeparator())
        sb.append("Target: ").append(CompanionPrefs.targetName(this)).append(System.lineSeparator())
        sb.append("Target id: ").append(CompanionPrefs.targetDeviceId(this)).append(System.lineSeparator())
        sb.append("Recognition model: ").append(ModelManager.isInstalled(this)).append(System.lineSeparator())
        sb.append("Service: ").append(VoiceService.status).append(System.lineSeparator()).append(System.lineSeparator())
        sb.append("Commands:").append(System.lineSeparator())
        entries.take(10).forEach { e ->
            sb.append("- ").append(e.optString("command", "")).append(" | ").append(e.optString("status", ""))
                .append(" | ").append(e.optString("target", "")).append(" | ").append(e.optLong("at", 0)).append(System.lineSeparator())
        }
        val i = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "SEVT diagnostics")
            putExtra(Intent.EXTRA_TEXT, sb.toString())
        }
        startActivity(Intent.createChooser(i, "Export diagnostics"))
        DiagLog.add("TEST", "Diagnostics exported")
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
