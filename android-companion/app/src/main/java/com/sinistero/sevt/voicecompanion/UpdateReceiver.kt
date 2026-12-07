package com.sinistero.sevt.voicecompanion

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build

/**
 * Receives genuine PackageInstaller results and persists them so the UI can
 * reconcile after the process is killed during package replacement.
 */
class UpdateReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        val message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: ""
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                CompanionPrefs.setUpdateState(context, AppUpdater.STATE_AWAITING_CONFIRMATION)
                CompanionPrefs.setUpdateLastResult(context, "awaiting-confirmation")
                DiagLog.add("UPDATE", "Android installation confirmation required")
                UpdateNotifier.show(context, "Confirm SEVT update", "Android needs your confirmation to install the downloaded update.")
                val confirmIntent = if (Build.VERSION.SDK_INT >= 33) {
                    intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(Intent.EXTRA_INTENT)
                }
                if (confirmIntent != null) {
                    confirmIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    try { context.startActivity(confirmIntent) } catch (e: Exception) {
                        DiagLog.add("UPDATE", "Could not open the installer prompt: ${e.message}", "WARN")
                    }
                }
            }
            PackageInstaller.STATUS_SUCCESS -> {
                val installed = try { AppUpdater.installedInfo(context) } catch (e: Exception) { null }
                CompanionPrefs.clearPendingInstall(context)
                CompanionPrefs.setUpdateState(context, AppUpdater.STATE_SUCCESS)
                CompanionPrefs.setUpdateLastResult(context, "success")
                if (installed != null) CompanionPrefs.setLastInstalledVersion(context, installed.versionName, installed.versionCode)
                CompanionPrefs.setUpdateSuccessShown(context, false)
                DiagLog.add("UPDATE", "Installation succeeded: running v${installed?.versionName} (${installed?.versionCode})")
                UpdateNotifier.show(context, "SEVT updated", "SEVT is now v${installed?.versionName ?: ""}. Tap to open.")
            }
            PackageInstaller.STATUS_FAILURE_ABORTED -> {
                CompanionPrefs.setUpdateState(context, AppUpdater.STATE_CANCELLED)
                CompanionPrefs.setUpdateLastResult(context, "cancelled")
                DiagLog.add("UPDATE", "Installation cancelled by the user; the verified package is kept", "WARN")
                UpdateNotifier.show(context, "SEVT update cancelled", "The verified update is still downloaded. Open SEVT to retry installation.")
            }
            PackageInstaller.STATUS_FAILURE_BLOCKED -> {
                CompanionPrefs.setUpdateState(context, AppUpdater.STATE_FAILED)
                CompanionPrefs.setUpdateLastResult(context, "blocked")
                DiagLog.add("UPDATE", "Installation blocked: $message", "ERROR")
                UpdateNotifier.show(context, "SEVT update blocked", "Android blocked the installation. $message")
            }
            PackageInstaller.STATUS_FAILURE_CONFLICT,
            PackageInstaller.STATUS_FAILURE_INCOMPATIBLE,
            PackageInstaller.STATUS_FAILURE_INVALID,
            PackageInstaller.STATUS_FAILURE_STORAGE -> {
                CompanionPrefs.setUpdateState(context, AppUpdater.STATE_FAILED)
                CompanionPrefs.setUpdateLastResult(context, "failed:$status")
                DiagLog.add("UPDATE", "Installation failed (status=$status): $message", "ERROR")
                UpdateNotifier.show(context, "SEVT update failed", "Android reported: ${reason(status)}. $message")
            }
            else -> {
                CompanionPrefs.setUpdateState(context, AppUpdater.STATE_FAILED)
                CompanionPrefs.setUpdateLastResult(context, "failed:$status")
                DiagLog.add("UPDATE", "Installation status=$status message=$message", "ERROR")
                UpdateNotifier.show(context, "SEVT update failed", "Android reported: ${reason(status)}.")
            }
        }
    }

    private fun reason(status: Int): String = when (status) {
        PackageInstaller.STATUS_FAILURE_ABORTED -> "cancelled"
        PackageInstaller.STATUS_FAILURE_BLOCKED -> "blocked by the system"
        PackageInstaller.STATUS_FAILURE_CONFLICT -> "signing or package conflict"
        PackageInstaller.STATUS_FAILURE_INCOMPATIBLE -> "incompatible package"
        PackageInstaller.STATUS_FAILURE_INVALID -> "invalid package"
        PackageInstaller.STATUS_FAILURE_STORAGE -> "not enough storage"
        else -> "installation failure ($status)"
    }
}
