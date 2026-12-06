package com.sinistero.sevt.voicecompanion

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import org.vosk.Model
import org.vosk.Recognizer
import kotlin.math.abs

/** Short local engine self-test: model load, AudioRecord, Vosk decode. No network, no beeps. */
object EngineSelfTest {
    @SuppressLint("MissingPermission")
    fun run(ctx: Context, done: (Boolean, String) -> Unit) {
        Thread {
            var model: Model? = null
            var rec: AudioRecord? = null
            try {
                if (!ModelManager.isInstalled(ctx)) { done(false, "Model is not installed"); return@Thread }
                DiagLog.add("MODEL", "Engine self-test: loading model")
                model = Model(ModelManager.modelDir(ctx).absolutePath)
                val recognizer = Recognizer(model, 16000f)
                val rate = 16000
                val min = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
                rec = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min * 2, 6400))
                if (rec.state != AudioRecord.STATE_INITIALIZED) throw IllegalStateException("AudioRecord could not initialize")
                rec.startRecording()
                val buf = ShortArray(3200)
                val end = System.currentTimeMillis() + 2000
                var frames = 0; var peak = 0.0
                while (System.currentTimeMillis() < end) {
                    val n = rec.read(buf, 0, buf.size)
                    if (n <= 0) continue
                    frames += n
                    for (i in 0 until n) peak = maxOf(peak, abs(buf[i] / 32768.0))
                    recognizer.acceptWaveForm(buf, n)
                }
                val text = try { recognizer.result } catch (e: Exception) { "" }
                recognizer.close()
                DiagLog.add("MODEL", "Engine self-test passed: frames=$frames peak=${"%.3f".format(peak)}")
                done(true, "Model loaded; audio frames=$frames; peak=${"%.3f".format(peak)}; ${if (text.isBlank()) "silence/no speech" else "decoded text available"}")
            } catch (e: Exception) {
                DiagLog.add("MODEL", "Engine self-test failed: ${e.message}", "ERROR")
                done(false, e.message ?: "Engine self-test failed")
            } finally {
                try { rec?.stop() } catch (e: Exception) {}
                try { rec?.release() } catch (e: Exception) {}
                try { model?.close() } catch (e: Exception) {}
            }
        }.start()
    }
}
