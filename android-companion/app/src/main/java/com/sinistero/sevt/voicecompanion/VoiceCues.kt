package com.sinistero.sevt.voicecompanion

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import android.os.Handler
import android.os.Looper

/** Brief local feedback on the media output route, at the phone's current volume. */
internal object VoiceCues {
    enum class Cue(val resource: Int, val durationMs: Long) {
        WAKE(R.raw.voice_wake, 380),
        REPLY(R.raw.voice_reply, 230),
        STOP(R.raw.voice_stop, 360)
    }

    private val main = Handler(Looper.getMainLooper())
    private var pool: SoundPool? = null
    private val samples = mutableMapOf<Cue, Int>()
    private val loaded = mutableSetOf<Int>()
    private var currentStream = 0

    fun prepare(context: Context) {
        val app = context.applicationContext
        main.post { prepareOnMain(app) }
    }

    private fun prepareOnMain(context: Context) {
        if (pool != null) return
        try {
            val attributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            val soundPool = SoundPool.Builder().setMaxStreams(1).setAudioAttributes(attributes).build()
            pool = soundPool
            soundPool.setOnLoadCompleteListener { _, sample, status ->
                if (status == 0) loaded.add(sample)
            }
            Cue.entries.forEach { cue -> samples[cue] = soundPool.load(context, cue.resource, 1) }
        } catch (_: RuntimeException) {
            pool?.release()
            pool = null
            samples.clear()
            loaded.clear()
        }
    }

    fun play(context: Context, cue: Cue, after: (() -> Unit)? = null) {
        val app = context.applicationContext
        main.post {
            prepareOnMain(app)
            val soundPool = pool
            val sample = samples[cue]
            var played = false
            if (soundPool != null && sample != null && sample in loaded) {
                if (currentStream != 0) soundPool.stop(currentStream)
                currentStream = soundPool.play(sample, 1f, 1f, 1, 0, 1f)
                played = currentStream != 0
            }
            if (after != null) {
                if (played) main.postDelayed({ after() }, cue.durationMs)
                else after()
            }
        }
    }
}
