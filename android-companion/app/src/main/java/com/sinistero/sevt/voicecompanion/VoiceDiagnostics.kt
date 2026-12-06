package com.sinistero.sevt.voicecompanion

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import kotlin.math.abs

/**
 * Genuine Speech-to-Text and Wake-Phrase diagnostic testing utilities.
 * Uses real AudioRecord and Vosk decoding. Never mocks or simulates recognition.
 */
object VoiceDiagnostics {

    interface SttCallback {
        fun onLevel(level: Float)
        fun onPartial(text: String)
        fun onFinal(text: String)
        fun onError(error: String)
        fun onComplete(fullText: String)
    }

    interface WakeCallback {
        fun onLevel(level: Float)
        fun onPartial(text: String)
        fun onResult(result: WakeWordMatcher.MatchResult)
        fun onError(error: String)
    }

    class TestSession(private val onStop: () -> Unit) {
        @Volatile private var active = true
        fun stop() {
            if (active) {
                active = false
                onStop()
            }
        }
        fun isActive(): Boolean = active
    }

    @SuppressLint("MissingPermission")
    private fun createAudioRecord(rate: Int, minBuf: Int): AudioRecord? {
        val bufSize = maxOf(minBuf * 2, 6400)
        val sources = listOf(
            MediaRecorder.AudioSource.MIC,
            MediaRecorder.AudioSource.VOICE_RECOGNITION,
            MediaRecorder.AudioSource.DEFAULT
        )
        for (src in sources) {
            try {
                val rec = AudioRecord(src, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufSize)
                if (rec.state == AudioRecord.STATE_INITIALIZED) return rec
                rec.release()
            } catch (e: Exception) {}
        }
        return null
    }

    fun startSttTest(
        ctx: Context,
        maxDurationMs: Long = 8000,
        callback: SttCallback
    ): TestSession {
        val running = java.util.concurrent.atomic.AtomicBoolean(true)
        var model: Model? = null
        var recognizer: Recognizer? = null
        var rec: AudioRecord? = null

        val session = TestSession {
            running.set(false)
            try { rec?.stop() } catch (e: Exception) {}
            try { rec?.release() } catch (e: Exception) {}
            try { recognizer?.close() } catch (e: Exception) {}
            try { model?.close() } catch (e: Exception) {}
        }

        Thread {
            try {
                if (!ModelManager.isInstalled(ctx)) {
                    callback.onError("Vosk recognition model is not installed")
                    return@Thread
                }
                DiagLog.add("DIAG", "Speech-to-Text diagnostic test started")
                model = Model(ModelManager.modelDir(ctx).absolutePath)
                val m = model ?: throw IllegalStateException("Model load failed")
                recognizer = Recognizer(m, 16000f)
                val rate = 16000
                val min = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
                rec = createAudioRecord(rate, min) ?: throw IllegalStateException("Could not initialize microphone")
                val r = rec ?: throw IllegalStateException("Microphone not available")

                r.startRecording()
                val buf = ShortArray(1600)
                val fullTranscript = StringBuilder()
                val deadline = System.currentTimeMillis() + maxDurationMs

                while (running.get() && System.currentTimeMillis() < deadline) {
                    val n = r.read(buf, 0, buf.size)
                    if (n <= 0) continue

                    var sum = 0.0
                    for (i in 0 until n) {
                        val v = buf[i] / 32768.0
                        sum += v * v
                    }
                    val rms = Math.sqrt(sum / n).toFloat().coerceIn(0f, 1f)
                    callback.onLevel(rms)

                    val sg = recognizer ?: break
                    val isFinal = sg.acceptWaveForm(buf, n)
                    if (isFinal) {
                        val json = sg.result
                        val txt = parseVoskJson(json, "text")
                        if (txt.isNotBlank()) {
                            if (fullTranscript.isNotEmpty()) fullTranscript.append(" ")
                            fullTranscript.append(txt)
                            callback.onFinal(txt)
                        }
                    } else {
                        val json = sg.partialResult
                        val part = parseVoskJson(json, "partial")
                        if (part.isNotBlank()) callback.onPartial(part)
                    }
                }

                val finalJson = recognizer?.finalResult ?: ""
                val remainder = parseVoskJson(finalJson, "text")
                if (remainder.isNotBlank()) {
                    if (fullTranscript.isNotEmpty()) fullTranscript.append(" ")
                    fullTranscript.append(remainder)
                }

                val result = fullTranscript.toString().trim()
                DiagLog.add("DIAG", "STT diagnostic completed: \"$result\"")
                callback.onComplete(result)
            } catch (e: Exception) {
                DiagLog.add("DIAG", "STT diagnostic error: ${e.message}", "ERROR")
                callback.onError(e.message ?: "Diagnostic failed")
            } finally {
                session.stop()
            }
        }.apply { name = "sevt-stt-diag"; start() }

        return session
    }

    fun startWakeTest(
        ctx: Context,
        assistantName: String,
        prefix: String,
        aliases: List<String>,
        standaloneEnabled: Boolean = false,
        maxDurationMs: Long = 8000,
        callback: WakeCallback
    ): TestSession {
        return startSttTest(ctx, maxDurationMs, object : SttCallback {
            override fun onLevel(level: Float) = callback.onLevel(level)
            override fun onPartial(text: String) {
                callback.onPartial(text)
                val match = WakeWordMatcher.match(text, assistantName, prefix, aliases, standaloneEnabled)
                if (match.matched) {
                    callback.onResult(match)
                }
            }
            override fun onFinal(text: String) {}
            override fun onError(error: String) = callback.onError(error)
            override fun onComplete(fullText: String) {
                val match = WakeWordMatcher.match(fullText, assistantName, prefix, aliases, standaloneEnabled)
                DiagLog.add(
                    "WAKE",
                    "Wake test ${if (match.matched) "PASSED" else "REJECTED"}: \"$fullText\" -> phrase='${match.matchedPhrase}' (${match.method})"
                )
                callback.onResult(match)
            }
        })
    }

    private fun parseVoskJson(json: String, key: String): String = try {
        JSONObject(json).optString(key, "").trim()
    } catch (e: Exception) { "" }
}
