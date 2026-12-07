package com.sinistero.sevt.voicecompanion

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/** Genuine, permission-respecting update notifications. */
object UpdateNotifier {
    const val CHANNEL = "sevt_updates"
    const val ID = 4202

    private fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        try {
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "SEVT updates", NotificationManager.IMPORTANCE_DEFAULT))
        } catch (e: Exception) {}
    }

    fun show(ctx: Context, title: String, text: String, ongoing: Boolean = false) {
        ensureChannel(ctx)
        try {
            val launch = Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val pi = PendingIntent.getActivity(ctx, 4202, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val builder = if (Build.VERSION.SDK_INT >= 26) {
                android.app.Notification.Builder(ctx, CHANNEL)
            } else {
                @Suppress("DEPRECATION") android.app.Notification.Builder(ctx)
            }
            builder.setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(android.app.Notification.BigTextStyle().bigText(text))
                .setContentIntent(pi)
                .setAutoCancel(!ongoing)
                .setOngoing(ongoing)
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(ID, builder.build())
        } catch (e: SecurityException) {
            DiagLog.add("UPDATE", "Notification permission not granted; notification skipped", "WARN")
        } catch (e: Exception) {
            DiagLog.add("UPDATE", "Notification failed: ${e.message}", "WARN")
        }
    }

    fun clear(ctx: Context) {
        try {
            (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(ID)
        } catch (e: Exception) {}
    }
}
