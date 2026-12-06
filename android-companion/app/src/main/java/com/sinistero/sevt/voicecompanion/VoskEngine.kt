package com.sinistero.sevt.voicecompanion

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer

/**
 * Silent local recognition using AudioRecord + Vosk. No SpeechRecognizer means
 * no OS activation tones and no Error 11 restart loop.
 */
class VoskEngine(
    private val model: Model,
    private val listener: Listener
) {
    interface Listener {
        fun onLevel(level: Float)
        fun onPartial(text: String)
        fun onFinal(text: String)
        fun onError(message: String)
        fun onStopped()
    }

    companion object { const val SAMPLE_RATE = 16000 }

    @Volatile private var running = false
    @Volatile private var stoppedByCaller = false
    private val recLock = Any()
    private var thread: Thread? = null
    private var record: AudioRecord? = null
    private var recognizer: Recognizer? = null

    fun prepare() {
        synchronized(recLock) {
            if (recognizer == null) recognizer = Recognizer(model, SAMPLE_RATE.toFloat())
        }
    }

    @SuppressLint("MissingPermission")
    private fun createAudioRecord(min: Int): AudioRecord? {
        val bufSize = maxOf(min * 2, 6400)
        val sources = listOf(
            MediaRecorder.AudioSource.MIC,
            MediaRecorder.AudioSource.VOICE_RECOGNITION,
            MediaRecorder.AudioSource.DEFAULT
        )
        for (src in sources) {
            try {
                val r = AudioRecord(src, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufSize)
                if (r.state == AudioRecord.STATE_INITIALIZED) return r
                r.release()
            } catch (e: Exception) {}
        }
        return null
    }

    @SuppressLint("MissingPermission")
    fun start() {
        if (running) return
        prepare()
        val min = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (min <= 0) { listener.onError("AudioRecord buffer unavailable"); return }
        val rec = createAudioRecord(min)
        if (rec == null || rec.state != AudioRecord.STATE_INITIALIZED) {
            rec?.release()
            listener.onError("Microphone could not be initialized")
            return
        }
        record = rec
        stoppedByCaller = false
        running = true
        try { rec.startRecording() } catch (e: Exception) {
            running = false; rec.release(); record = null; listener.onError(e.message ?: "Recording failed"); return
        }
        thread = Thread {
            val shortBuf = ShortArray(3200)
            while (running) {
                val n = try { rec.read(shortBuf, 0, shortBuf.size) } catch (e: Exception) { -1 }
                if (n <= 0) { if (!running) break; continue }
                var sum = 0.0
                for (i in 0 until n) { val v = shortBuf[i] / 32768.0; sum += v * v }
                listener.onLevel(Math.sqrt(sum / n).toFloat().coerceIn(0f, 1f))
                var finalTxt = ""
                var partTxt = ""
                synchronized(recLock) {
                    val sg = recognizer
                    if (sg != null && running) {
                        val end = try { sg.acceptWaveForm(shortBuf, n) } catch (e: Exception) { listener.onError(e.message ?: "Recognition failed"); false }
                        if (end) finalTxt = jsonText(sg.result) else partTxt = jsonText(sg.partialResult)
                    }
                }
                if (finalTxt.isNotBlank()) listener.onFinal(finalTxt)
                else if (partTxt.isNotBlank()) listener.onPartial(partTxt)
            }
            if (!stoppedByCaller) listener.onStopped()
        }.apply { name = "sevt-vosk"; start() }
    }

    fun stop(finalize: Boolean) {
        stoppedByCaller = true
        running = false
        val rec = record
        record = null
        try { rec?.stop() } catch (e: Exception) {}
        try { rec?.release() } catch (e: Exception) {}
        try { thread?.join(600) } catch (e: Exception) {}
        thread = null
        var text = ""
        synchronized(recLock) {
            val sg = recognizer
            if (finalize && sg != null) {
                text = try { jsonText(sg.finalResult) } catch (e: Exception) { "" }
            }
        }
        if (text.isNotBlank()) listener.onFinal(text)
    }

    fun close() {
        stop(false)
        synchronized(recLock) {
            try { recognizer?.close() } catch (e: Exception) {}
            recognizer = null
        }
    }

    private fun jsonText(json: String): String = try {
        JSONObject(json).optString("text", "").ifBlank { JSONObject(json).optString("partial", "") }.trim()
    } catch (e: Exception) { "" }
}
