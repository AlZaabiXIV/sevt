package com.sinistero.sevt.voicecompanion

import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Collections
import java.util.Date
import java.util.Locale
import java.util.concurrent.CopyOnWriteArrayList

/** Bounded, sanitized runtime diagnostic stream. Never stores secrets or audio. */
object DiagLog {
    data class Event(val at: Long, val category: String, val severity: String, val message: String)

    private const val MAX = 500
    private val events = CopyOnWriteArrayList<Event>()
    private val fmt = SimpleDateFormat("HH:mm:ss", Locale.US)

    fun add(category: String, message: String, severity: String = "INFO") {
        val clean = sanitize(message)
        events.add(Event(System.currentTimeMillis(), category.uppercase(Locale.US), severity.uppercase(Locale.US), clean))
        while (events.size > MAX) events.removeAt(0)
    }

    fun snapshot(): List<Event> = events.toList()

    fun clear() { events.clear() }

    fun format(e: Event): String = "[${fmt.format(Date(e.at))}] [${e.category}] [${e.severity}] ${e.message}"

    fun exportTxt(list: List<Event> = snapshot()): String = list.joinToString("\n") { format(it) }

    fun exportJson(list: List<Event> = snapshot()): String {
        val arr = JSONArray()
        list.forEach { e ->
            arr.put(JSONObject().put("time", e.at).put("category", e.category).put("severity", e.severity).put("message", e.message))
        }
        return JSONObject().put("app", "SEVT AI Voice Companion").put("version", Config.APP_VERSION).put("events", arr).toString(2)
    }

    /** Redacts common secret shapes before anything reaches display or export. */
    fun sanitize(input: String): String {
        var s = input
        s = s.replace(Regex("(?i)bearer\\s+[A-Za-z0-9._-]+"), "Bearer [REDACTED]")
        s = s.replace(Regex("eyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}"), "[TOKEN REDACTED]")
        s = s.replace(Regex("(?i)(password|passwd|api[_-]?key|refresh[_-]?token|access[_-]?token)\\s*[=:]\\s*\\S+"), "$1=[REDACTED]")
        s = s.replace(Regex("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}"), "[EMAIL REDACTED]")
        s = s.replace(Regex("\\b[0-9]{6}\\b"), "[CODE REDACTED]")
        return s.take(600)
    }
}
