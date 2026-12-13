package com.sinistero.sevt.voicecompanion

/** The local stop command stays available even without a reachable SEVT target. */
internal fun isStopListening(text: String): Boolean =
    Regex("""^stop\s+listening[.!?]*$""", RegexOption.IGNORE_CASE).matches(text.trim())
