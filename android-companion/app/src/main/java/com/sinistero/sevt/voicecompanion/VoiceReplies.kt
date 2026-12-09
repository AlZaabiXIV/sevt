package com.sinistero.sevt.voicecompanion

import android.content.Context
import android.media.AudioAttributes
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.UUID

internal object VoiceReplies {
    private val main = Handler(Looper.getMainLooper())
    private var engine: TextToSpeech? = null
    private var ready = false
    private var pending = ""
    @Volatile private var utterance: String? = null
    val speaking: Boolean get() = utterance != null

    fun speak(context: Context, message: String) {
        if (message.isBlank()) return
        val app = context.applicationContext
        main.post {
            if (VoiceService.pttActive) return@post
            pending = message
            if (ready) playPending()
            else if (engine == null) {
                engine = TextToSpeech(app) { status ->
                    main.post initialized@{
                        if (status != TextToSpeech.SUCCESS) {
                            engine?.shutdown()
                            engine = null
                            pending = ""
                            return@initialized
                        }
                        engine?.setAudioAttributes(
                            AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_ASSISTANT)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                                .build()
                        )
                        engine?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                            override fun onStart(utteranceId: String) = Unit
                            override fun onDone(utteranceId: String) = end(utteranceId)
                            @Deprecated("Required by older text-to-speech engines")
                            override fun onError(utteranceId: String) = end(utteranceId)
                        })
                        ready = true
                        playPending()
                    }
                }
            }
        }
    }

    fun interrupt() {
        pending = ""
        utterance = null
        engine?.stop()
    }

    private fun end(id: String) {
        main.post { if (utterance == id) utterance = null }
    }

    private fun playPending() {
        val text = pending
        pending = ""
        if (text.isBlank() || VoiceService.pttActive) return
        val id = UUID.randomUUID().toString()
        utterance = id
        if (engine?.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) utterance = null
    }
}
