package com.sinistero.sevt.voicecompanion

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

class SplashActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(7, 9, 12)
        window.navigationBarColor = Color.rgb(7, 9, 12)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.rgb(7, 9, 12))
        }
        val logo = ImageView(this).apply { setImageResource(R.drawable.sevt_logo) }
        root.addView(logo, LinearLayout.LayoutParams((240 * resources.displayMetrics.density).toInt(), LinearLayout.LayoutParams.WRAP_CONTENT))
        val title = TextView(this).apply {
            text = "AI Voice Companion"
            setTextColor(Color.rgb(240, 168, 32))
            textSize = 16f
            gravity = Gravity.CENTER
            setPadding(0, (20 * resources.displayMetrics.density).toInt(), 0, 0)
        }
        root.addView(title)
        setContentView(root)
        DiagLog.add("SYSTEM", "Application launched")
        Handler(Looper.getMainLooper()).postDelayed({
            startActivity(Intent(this, MainActivity::class.java))
            finish()
        }, 850)
    }
}
