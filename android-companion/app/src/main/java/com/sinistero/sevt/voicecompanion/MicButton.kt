package com.sinistero.sevt.voicecompanion

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.os.Handler
import android.os.Looper
import android.view.MotionEvent
import android.view.View
import kotlin.math.abs

/** One circular control: short tap toggles continuous listening; 1s hold is PTT. */
class MicButton(context: Context) : View(context) {
    var onTap: (() -> Unit)? = null
    var onHoldStart: (() -> Unit)? = null
    var onHoldEnd: ((cancelled: Boolean) -> Unit)? = null
    var ringColor: Int = Color.rgb(240, 168, 32)
    var active: Boolean = false
    var visualState: String = "disabled"
        set(v) { if (field != v) { field = v; invalidate() } }
    var hapticsEnabled: Boolean = true
    var label: String = ""

    private val handler = Handler(Looper.getMainLooper())
    private var downAt = 0L
    private var longFired = false
    private var downX = 0f
    private var downY = 0f
    private val slop = 28 * resources.displayMetrics.density
    private val longRunnable = Runnable {
        longFired = true
        if (hapticsEnabled) performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS)
        onHoldStart?.invoke()
        invalidate()
    }

    private val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 5f }
    private val mic = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL; color = Color.WHITE }
    private val glyph = Path()

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val want = (210 * resources.displayMetrics.density).toInt()
        val w = resolveSize(want, widthMeasureSpec)
        val h = resolveSize(want, heightMeasureSpec)
        setMeasuredDimension(minOf(w, h), minOf(w, h))
    }

    override fun onDraw(canvas: Canvas) {
        val cx = width / 2f; val cy = height / 2f
        val r = minOf(width, height) / 2f - 12
        val st = if (longFired) "ptt" else visualState
        bg.color = when (st) {
            "ptt" -> Color.rgb(46, 168, 255)
            "listening" -> Color.rgb(240, 168, 32)
            "processing", "initializing" -> Color.rgb(138, 92, 246)
            "success" -> Color.rgb(67, 176, 107)
            "error" -> Color.rgb(220, 90, 80)
            else -> Color.rgb(30, 37, 46)
        }
        canvas.drawCircle(cx, cy, r, bg)
        ring.color = when (st) {
            "ptt" -> Color.rgb(120, 200, 255)
            "listening" -> Color.rgb(255, 217, 122)
            "processing", "initializing" -> Color.rgb(186, 156, 255)
            "success" -> Color.rgb(130, 224, 165)
            "error" -> Color.rgb(255, 145, 138)
            else -> Color.rgb(90, 100, 114)
        }
        canvas.drawCircle(cx, cy, r, ring)
        val scale = r / 100f
        glyph.reset()
        glyph.addRoundRect(cx - 17 * scale, cy - 44 * scale, cx + 17 * scale, cy + 8 * scale, 17 * scale, 17 * scale, Path.Direction.CW)
        glyph.moveTo(cx - 38 * scale, cy - 8 * scale)
        glyph.quadTo(cx, cy + 48 * scale, cx + 38 * scale, cy - 8 * scale)
        glyph.moveTo(cx, cy + 46 * scale); glyph.lineTo(cx, cy + 70 * scale)
        mic.color = if (st == "listening" || st == "ptt" || st == "success") Color.rgb(7, 9, 12) else Color.WHITE
        canvas.drawPath(glyph, mic)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downAt = System.currentTimeMillis(); longFired = false
                downX = event.x; downY = event.y
                handler.postDelayed(longRunnable, 1000)
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                if (!longFired && (abs(event.x - downX) > slop || abs(event.y - downY) > slop)) {
                    handler.removeCallbacks(longRunnable)
                    downAt = 0
                }
                return true
            }
            MotionEvent.ACTION_UP -> {
                handler.removeCallbacks(longRunnable)
                if (longFired) { longFired = false; onHoldEnd?.invoke(false); invalidate(); return true }
                if (downAt > 0 && System.currentTimeMillis() - downAt < 1000) {
                    if (hapticsEnabled) performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY)
                    onTap?.invoke(); performClick(); return true
                }
                downAt = 0
                return true
            }
            MotionEvent.ACTION_CANCEL -> {
                handler.removeCallbacks(longRunnable)
                if (longFired) { longFired = false; onHoldEnd?.invoke(true) }
                downAt = 0; invalidate()
                return true
            }
        }
        return super.onTouchEvent(event)
    }
}
