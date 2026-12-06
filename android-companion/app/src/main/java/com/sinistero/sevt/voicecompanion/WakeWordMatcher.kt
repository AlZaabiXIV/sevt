package com.sinistero.sevt.voicecompanion

import java.util.Locale
import kotlin.math.abs
import kotlin.math.min

/**
 * Robust wake-phrase matching supporting exact, phonetic, Levenshtein fuzzy,
 * and conversational prefixes. Works identically across continuous listening
 * and diagnostic wake tests.
 */
object WakeWordMatcher {

    data class MatchResult(
        val matched: Boolean,
        val matchedPhrase: String,
        val command: String,
        val method: String,
        val rawText: String,
        val normalizedText: String,
        val rejectionReason: String = ""
    )

    private val PHONETICS = mapOf(
        "may" to listOf("may", "me", "mai", "mae", "mei", "my", "day", "mate"),
        "sini" to listOf("sini", "siney", "cini", "cinny", "seeny", "sinee", "city", "sitting", "sitty"),
        "sin" to listOf("sin", "sign", "seen", "sen", "sinn", "sing"),
        "tesla" to listOf("tesla", "teslas", "tessa", "test la", "tess la", "dezla", "tasla", "the star", "the slaw", "tezla", "tasker", "duster"),
        "hind" to listOf("hind", "hinde", "hynd", "end"),
        "lulu" to listOf("lulu", "lou lou", "loulou", "lue lue"),
        "jarvis" to listOf("jarvis", "jarves", "jarviss")
    )

    fun normalize(s: String): String =
        s.lowercase(Locale.ROOT)
            .replace(Regex("[^\\p{L}\\p{N} ]+"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()

    fun lev(s1: String, s2: String): Int {
        if (s1.length < s2.length) return lev(s2, s1)
        if (s2.isEmpty()) return s1.length
        var prev = IntArray(s2.length + 1) { it }
        for (i in s1.indices) {
            val curr = IntArray(s2.length + 1)
            curr[0] = i + 1
            for (j in s2.indices) {
                val cost = if (s1[i] == s2[j]) 0 else 1
                curr[j + 1] = minOf(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost)
            }
            prev = curr
        }
        return prev[s2.length]
    }

    fun match(
        text: String,
        assistantName: String,
        prefixPref: String = "any",
        aliases: List<String> = emptyList(),
        standaloneEnabled: Boolean = false
    ): MatchResult {
        val norm = normalize(text)
        if (norm.isBlank()) {
            return MatchResult(false, "", "", "empty", text, norm, "Speech text was empty")
        }

        val prefixes = when (prefixPref.lowercase(Locale.ROOT)) {
            "any" -> listOf("hey", "hi", "hello")
            "hey", "hi", "hello" -> listOf(prefixPref.lowercase(Locale.ROOT))
            else -> listOf("hey", "hi", "hello")
        }
        val names = (listOf(assistantName) + aliases).filter { it.isNotBlank() }
        val words = norm.split(" ")

        // 1. Exact or phonetic phrase match anywhere in utterance (word boundary aligned)
        for (pre in prefixes) {
            for (name in names) {
                val base = normalize(name)
                val variants = (listOf(base) + (PHONETICS[base] ?: emptyList())).distinct()
                for (v in variants) {
                    val phrase = "$pre $v".trim()
                    val idx = norm.indexOf(phrase)
                    if (idx != -1) {
                        val afterIdx = idx + phrase.length
                        val beforeOk = (idx == 0 || norm[idx - 1] == ' ')
                        val afterOk = (afterIdx == norm.length || norm[afterIdx] == ' ')
                        if (beforeOk && afterOk) {
                            val cmd = norm.substring(afterIdx).trim()
                            return MatchResult(true, phrase, cmd, "exact_or_phonetic", text, norm)
                        }
                    }
                }
            }
        }

        // 2. Fuzzy Levenshtein match: <prefix> <candidate_word>
        for (i in words.indices) {
            val w = words[i]
            if (w in prefixes && i + 1 < words.size) {
                val candidate = words[i + 1]
                for (name in names) {
                    val base = normalize(name)
                    if (base.length >= 4 && abs(candidate.length - base.length) <= 2) {
                        if (lev(candidate, base) <= 2) {
                            val phrase = "$w $candidate"
                            val cmd = words.drop(i + 2).joinToString(" ").trim()
                            return MatchResult(true, phrase, cmd, "fuzzy_levenshtein", text, norm)
                        }
                    }
                }
            }
        }

        // 3. Direct assistant name without a greeting prefix. Only when the user
        // has explicitly enabled standalone invocation: without a prefix this
        // could otherwise trigger on ordinary conversation.
        if (standaloneEnabled) for (name in names) {
            val base = normalize(name)
            val variants = (listOf(base) + (PHONETICS[base] ?: emptyList())).distinct()
            for (v in variants) {
                if (norm == v) {
                    return MatchResult(true, v, "", "name_standalone", text, norm)
                }
                if (norm.startsWith("$v ")) {
                    val cmd = norm.substring(v.length).trim()
                    return MatchResult(true, v, cmd, "name_direct", text, norm)
                }
            }
        }

        val expectedPhrases = prefixes.map { "$it $assistantName" }.joinToString(", ")
        return MatchResult(
            false, "", "", "no_match", text, norm,
            "Utterance does not contain expected wake phrase (e.g. $expectedPhrases)"
        )
    }
}
