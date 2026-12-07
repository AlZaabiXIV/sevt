package com.sinistero.sevt.voicecompanion

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

/**
 * Handles ACTION_MY_PACKAGE_REPLACED after an in-place update.
 *
 * Android does not guarantee that an application may launch an Activity from the
 * background. The receiver therefore attempts a normal launch and, if the
 * platform refuses it, posts a one-tap "Open SEVT" notification so the owner is
 * never left without a way back in. The pending-update flag makes the success
 * dialog appear on the next launch either way.
 */
class RelaunchReceiver : BroadcastReceiver() {
    companion object {
        const val CHANNEL = "sevt_updates"
        const val NOTIFICATION_ID = 4202
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return

        CompanionPrefs.setPendingRelaunch(context, true)
        DiagLog.add("UPDATE", "Package replaced; attempting automatic relaunch")

        val open = Intent(context, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            putExtra("sevt_after_update", true)
        }

        var launched = false
        try {
            context.startActivity(open)
            launched = true
        } catch (e: Exception) {
            // Background activity launch is restricted on modern Android.
            launched = false
        }

        if (!launched) {
            CompanionPrefs.setAutoRelaunchBlocked(context, true)
            DiagLog.add("UPDATE", "Automatic relaunch was blocked by Android; posting Open SEVT notification", "WARN")
            postOpenNotification(context, open)
        } else {
            CompanionPrefs.setAutoRelaunchBlocked(context, false)
            DiagLog.add("UPDATE", "Automatic relaunch started")
        }
    }

    private fun postOpenNotification(context: Context, open: Intent) {
        try {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= 26) {
                val ch = NotificationChannel(CHANNEL, "SEVT updates", NotificationManager.IMPORTANCE_DEFAULT)
                ch.description = "Update completion and relaunch"
                nm.createNotificationChannel(ch)
            }
            val pi = PendingIntent.getActivity(
                context, 0, open,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            )
            val n = Notification.Builder(context, CHANNEL)
                .setContentTitle("SEVT was updated")
                .setContentText("Tap to open SEVT AI Voice Companion")
                .setSmallIcon(R.drawable.ic_stat_sevt)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            nm.notify(NOTIFICATION_ID, n)
        } catch (e: Exception) {
            DiagLog.add("UPDATE", "Could not post relaunch notification: ${e.message}", "WARN")
        }
    }
}
