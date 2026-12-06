package com.sinistero.sevt.voicecompanion

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Encrypts access/refresh tokens with an Android Keystore AES-GCM key. */
object SecureStore {
    private const val PREFS = "sevt_voice_secure"
    private const val ALIAS = "sevt_voice_companion_key"
    private const val IV = "iv"
    private const val DATA = "data"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = ks.getKey(ALIAS, null) as? SecretKey
        if (existing != null) return existing
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        )
        return gen.generateKey()
    }

    fun put(ctx: Context, name: String, value: String?) {
        val p = prefs(ctx)
        if (value == null) {
            p.edit().remove(name).apply()
            return
        }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        p.edit()
            .putString("$name.$IV", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .putString("$name.$DATA", Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .apply()
    }

    fun get(ctx: Context, name: String): String? {
        val p = prefs(ctx)
        val iv = p.getString("$name.$IV", null) ?: return null
        val data = p.getString("$name.$DATA", null) ?: return null
        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP)))
            String(cipher.doFinal(Base64.decode(data, Base64.NO_WRAP)), Charsets.UTF_8)
        } catch (e: Exception) {
            null
        }
    }

    fun remove(ctx: Context, name: String) {
        prefs(ctx).edit().remove("$name.$IV").remove("$name.$DATA").apply()
    }
}
