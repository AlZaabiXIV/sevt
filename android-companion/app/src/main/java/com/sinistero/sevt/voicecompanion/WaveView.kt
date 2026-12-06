package com.sinistero.sevt.voicecompanion

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.View
import kotlin.math.sin

/** Draws real microphone RMS bars only while capture is active. */
class WaveView(context: Context) : View(context) {
    var level: Float = 0f
        set(v) { field = v.coerceIn(0f, 1f); invalidate() }
    var active: Boolean = false
        set(v) { field = v; invalidate() }

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(240, 168, 32) }

    override fun onDraw(canvas: Canvas) {
        if (!active) return
        val w = width.toFloat(); val h = height.toFloat()
        val bars = 24
        val gap = w / bars
        val mid = h / 2f
        for (i in 0 until bars) {
            val phase = sin((System.currentTimeMillis() / 140.0) + i * 0.55)
            val energy = level * (0.55f + 0.45f * phase.toFloat())
            val bh = (h * 0.08f + h * 0.82f * energy).coerceAtLeast(4f)
            val x = i * gap + gap / 2f
            canvas.drawRoundRect(x - gap * 0.22f, mid - bh / 2, x + gap * 0.22f, mid + bh / 2, gap * 0.3f, gap * 0.3f, paint)
        }
    }
}
