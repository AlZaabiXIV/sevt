package com.sinistero.sevt.voicecompanion

import android.content.Context

/**
 * Stage 03.4 — Automatic Session Management (ASM).
 *
 * Confirmed root cause of the "JWT expired" failure during device authorisation:
 * the ITDM calls in MainActivity used the access token that was stored at sign-in,
 * with no expiry check and no refresh. The only refresh logic lived inside the
 * voice service, which was stopped at the time. Supabase access tokens expire
 * after about an hour, so every authenticated RPC then returned
 * {"message":"JWT expired"} and that raw text was shown to the owner.
 *
 * This object provides:
 *  - proactive renewal before expiry (with a safety margin),
 *  - single-flight refresh so concurrent callers share one rotation,
 *  - reactive recovery: an authentication failure triggers one refresh + retry.
 */
object SessionManager {

    class AuthRequiredException(message: String) : Exception(message)

    private val lock = Any()
    private const val MARGIN_MS = 90_000L

    @Volatile var lastAuthFailureAt: Long = 0L
        private set

    fun hasSession(ctx: Context): Boolean =
        !CompanionPrefs.accessToken(ctx).isNullOrBlank()

    /** True when the stored access token is still comfortably valid. */
    fun isFresh(ctx: Context): Boolean {
        val exp = CompanionPrefs.tokenExpiresAt(ctx)
        if (exp <= 0) return false
        return System.currentTimeMillis() < exp - MARGIN_MS
    }

    /** Returns a usable access token, renewing it when necessary. */
    fun ensure(ctx: Context, force: Boolean = false): String? {
        val stored = CompanionPrefs.accessToken(ctx)
        if (stored.isNullOrBlank()) return null
        val refresh = CompanionPrefs.refreshToken(ctx)
        val needs = force || !isFresh(ctx)
        if (!needs) return stored
        if (refresh.isNullOrBlank()) return null

        synchronized(lock) {
            // Another caller may have renewed while this one waited.
            val now = CompanionPrefs.accessToken(ctx)
            if (!force && !now.isNullOrBlank() && now != stored && isFresh(ctx)) return now
            if (force && !now.isNullOrBlank() && now != stored && isFresh(ctx)) return now

            if (refresh.isNullOrBlank()) return null
            return SupabaseClient.refresh(refresh).map { s ->
                CompanionPrefs.setTokens(ctx, s.accessToken, s.refreshToken.ifBlank { refresh }, s.expiresIn)
                if (s.userId.isNotBlank()) CompanionPrefs.setAccount(ctx, s.userId, s.email)
                DiagLog.add("AUTH", "Account session renewed automatically")
                s.accessToken
            }.getOrElse { e ->
                lastAuthFailureAt = System.currentTimeMillis()
                DiagLog.add("AUTH", "Session renewal failed: ${e.message}", "WARN")
                null
            }
        }
    }

    /** A single authentication failure that a refresh may fix. */
    private fun isAuthFailure(e: Throwable?): Boolean {
        val m = (e?.message ?: "").lowercase()
        return m.contains("jwt expired") ||
            m.contains("jwt is expired") ||
            m.contains("invalid jwt") ||
            m.contains("pgrst301") ||
            m.contains("http 401") ||
            m.contains("401")
    }

    /**
     * Runs an authenticated operation with proactive renewal and, on an
     * authentication failure only, one refresh and one retry. Safe because the
     * failing call did not execute; genuine business errors are never retried.
     */
    fun <T> run(ctx: Context, block: (String) -> Result<T>): Result<T> {
        val t1 = ensure(ctx)
            ?: return Result.failure(AuthRequiredException("Account session expired \u2014 sign in again."))
        val r1 = block(t1)
        if (r1.isSuccess) return r1
        if (!isAuthFailure(r1.exceptionOrNull())) return r1
        val t2 = ensure(ctx, force = true)
            ?: return Result.failure(AuthRequiredException("Account session expired \u2014 sign in again."))
        return block(t2)
    }

    /** Converts an exception into a message safe to show the owner. */
    fun friendly(e: Throwable?): String {
        if (e is AuthRequiredException) return e.message ?: "Sign in again."
        val m = (e?.message ?: "").trim()
        if (isAuthFailure(e)) return "Account session expired \u2014 sign in again."
        return m.ifBlank { "Operation failed" }
    }
}
