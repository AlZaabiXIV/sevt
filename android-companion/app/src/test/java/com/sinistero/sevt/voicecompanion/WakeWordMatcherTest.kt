package com.sinistero.sevt.voicecompanion

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Stage 02.2/03 wake-phrase matching contracts.
 * Pure JVM logic: no Android APIs, no microphone, no network.
 */
class WakeWordMatcherTest {

    private fun m(text: String, name: String = "Tesla", prefix: String = "hey",
                  aliases: List<String> = emptyList(), standalone: Boolean = false) =
        WakeWordMatcher.match(text, name, prefix, aliases, standalone)

    @Test
    fun exactPhraseWithCommandIsMatched() {
        val r = m("hey tesla open gps")
        assertTrue(r.matched)
        assertEquals("hey tesla", r.matchedPhrase)
        assertEquals("open gps", r.command)
    }

    @Test
    fun exactPhraseWithoutCommandIsMatched() {
        val r = m("hey tesla")
        assertTrue(r.matched)
        assertEquals("", r.command)
    }

    @Test
    fun phoneticDecodingOfTeslaIsAccepted() {
        assertTrue(m("hey dezla open gps").matched)
        assertTrue(m("hey tessa play media").matched)
        assertTrue(m("hey tasla").matched)
    }

    @Test
    fun fuzzyDecodingWithinTwoEditsIsAccepted() {
        // "teslq" is one edit from "tesla".
        assertTrue(m("hey teslq open gps").matched)
    }

    @Test
    fun defaultAssistantNameMayIsMatched() {
        assertTrue(m("hey may", name = "May").matched)
        assertTrue(m("hey me", name = "May").matched)
    }

    @Test
    fun greetingPrefixPreferenceIsRespected() {
        // prefix = "hey" must not accept "hi" / "hello".
        assertFalse(m("hi tesla", prefix = "hey").matched)
        assertFalse(m("hello tesla", prefix = "hey").matched)
        assertTrue(m("hey tesla", prefix = "hey").matched)
    }

    @Test
    fun anyPrefixAcceptsHeyHiHello() {
        assertTrue(m("hey tesla", prefix = "any").matched)
        assertTrue(m("hi tesla", prefix = "any").matched)
        assertTrue(m("hello tesla", prefix = "any").matched)
    }

    @Test
    fun ordinaryConversationDoesNotActivate() {
        assertFalse(m("let us go to the mall of the emirates").matched)
        assertFalse(m("what is the weather like today").matched)
        assertFalse(m("the tesla dealership is closed").matched)
    }

    @Test
    fun standaloneNameIsIgnoredByDefault() {
        assertFalse(m("tesla").matched)
        assertFalse(m("tesla open gps").matched)
    }

    @Test
    fun standaloneNameWorksWhenExplicitlyEnabled() {
        val r = m("tesla open gps", standalone = true)
        assertTrue(r.matched)
        assertEquals("open gps", r.command)
    }

    @Test
    fun aliasesAreRecognized() {
        val r = m("hey jarvis open gps", name = "Tesla", aliases = listOf("Jarvis"))
        assertTrue(r.matched)
        assertEquals("open gps", r.command)
    }

    @Test
    fun emptyAndNoiseInputIsRejected() {
        assertFalse(m("").matched)
        assertFalse(m("!!!").matched)
        assertFalse(m("   ").matched)
    }

    @Test
    fun unrelatedNameDoesNotMatch() {
        assertFalse(m("hey alexa open gps").matched)
        assertFalse(m("hey siri").matched)
    }

    @Test
    fun commandExtractionPreservesRemainder() {
        val r = m("hey tesla navigate to mall of the emirates")
        assertTrue(r.matched)
        assertEquals("navigate to mall of the emirates", r.command)
    }
}
