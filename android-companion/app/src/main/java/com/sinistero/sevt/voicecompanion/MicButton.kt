package com.sinistero.sevt.voicecompanion

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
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
    private val micFill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val micStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val cradlePath = Path()
    private val cradleRect = RectF()

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val want = (150 * resources.displayMetrics.density).toInt()
        val w = resolveSize(want, widthMeasureSpec)
        val h = resolveSize(want, heightMeasureSpec)
        setMeasuredDimension(minOf(w, h), minOf(w, h))
    }

    override fun onDraw(canvas: Canvas) {
        val cx = width / 2f
        val cy = height / 2f
        val r = minOf(width, height) / 2f - 10f
        val st = if (longFired) "ptt" else visualState

        bg.color = when (st) {
            "ptt" -> Color.rgb(46, 168, 255)
            "listening" -> Color.rgb(240, 168, 32)
            "processing", "initializing" -> Color.rgb(138, 92, 246)
            "success" -> Color.rgb(67, 176, 107)
            "error" -> Color.rgb(220, 90, 80)
            else -> Color.rgb(22, 28, 36)
        }
        canvas.drawCircle(cx, cy, r, bg)

        ring.color = when (st) {
            "ptt" -> Color.rgb(120, 200, 255)
            "listening" -> Color.rgb(255, 217, 122)
            "processing", "initializing" -> Color.rgb(186, 156, 255)
            "success" -> Color.rgb(130, 224, 165)
            "error" -> Color.rgb(255, 145, 138)
            else -> Color.rgb(65, 75, 88)
        }
        ring.strokeWidth = if (st == "listening" || st == "ptt") 6f else 4f
        canvas.drawCircle(cx, cy, r, ring)

        val iconColor = if (st == "listening" || st == "ptt" || st == "success") Color.rgb(7, 9, 12) else Color.WHITE
        micFill.color = iconColor
        micStroke.color = iconColor

        val s = r / 75f
        micStroke.strokeWidth = 4.2f * s

        // 1. Pill capsule
        val capW = 12f * s
        val capH = 26f * s
        val capTop = cy - 22f * s
        canvas.drawRoundRect(cx - capW, capTop, cx + capW, capTop + capH, capW, capW, micFill)

        // 2. Cradle around capsule
        val cradleW = 20f * s
        val cradleH = 22f * s
        val cradleTop = cy - 8f * s
        cradleRect.set(cx - cradleW, cradleTop, cx + cradleW, cradleTop + cradleH)
        cradlePath.reset()
        cradlePath.arcTo(cradleRect, 0f, 180f, false)
        canvas.drawPath(cradlePath, micStroke)

        // 3. Vertical stem
        val stemBot = cradleRect.bottom + 10f * s
        canvas.drawLine(cx, cradleRect.bottom, cx, stemBot, micStroke)

        // 4. Horizontal base
        val baseW = 14f * s
        canvas.drawLine(cx - baseW, stemBot, cx + baseW, stemBot, micStroke)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downAt = System.currentTimeMillis()
                longFired = false
                downX = event.x
                downY = event.y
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
                if (longFired) {
                    longFired = false
                    onHoldEnd?.invoke(false)
                    invalidate()
                    return true
                }
                if (downAt > 0 && System.currentTimeMillis() - downAt < 1000) {
                    if (hapticsEnabled) performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY)
                    onTap?.invoke()
                    performClick()
                    return true
                }
                downAt = 0
                return true
            }
            MotionEvent.ACTION_CANCEL -> {
                handler.removeCallbacks(longRunnable)
                if (longFired) {
                    longFired = false
                    onHoldEnd?.invoke(true)
                }
                downAt = 0
                invalidate()
                return true
            }
        }
        return super.onTouchEvent(event)
    }
}
