package com.sinistero.sevt.voicecompanion

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VoiceStopCommandTest {
    @Test
    fun recognizesTheLocalStopPhrase() {
        assertTrue(isStopListening("stop listening"))
        assertTrue(isStopListening("  Stop   listening!  "))
    }

    @Test
    fun leavesUnrelatedCommandsAlone() {
        assertFalse(isStopListening("stop the movie"))
        assertFalse(isStopListening("don't stop listening"))
        assertFalse(isStopListening("stop listening to music"))
    }
}
