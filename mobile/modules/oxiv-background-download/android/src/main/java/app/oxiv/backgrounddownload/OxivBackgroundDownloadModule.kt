package app.oxiv.backgrounddownload

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class OxivBackgroundDownloadModule : Module() {
  companion object {
    private const val NOTIFICATION_PERMISSION_REQUEST_CODE = 41010
  }

  override fun definition() = ModuleDefinition {
    Name("OxivBackgroundDownload")

    Function("isSupported") {
      true
    }

    Function("hasNotificationPermission") {
      val ctx = appContext.reactContext ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
        return@Function true
      }
      ContextCompat.checkSelfPermission(
        ctx,
        Manifest.permission.POST_NOTIFICATIONS
      ) == PackageManager.PERMISSION_GRANTED
    }

    Function("requestNotificationPermission") {
      val ctx = appContext.reactContext ?: return@Function false
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
        return@Function true
      }
      val alreadyGranted = ContextCompat.checkSelfPermission(
        ctx,
        Manifest.permission.POST_NOTIFICATIONS
      ) == PackageManager.PERMISSION_GRANTED
      if (alreadyGranted) {
        return@Function true
      }
      val activity = appContext.currentActivity ?: return@Function false
      try {
        ActivityCompat.requestPermissions(
          activity,
          arrayOf(Manifest.permission.POST_NOTIFICATIONS),
          NOTIFICATION_PERMISSION_REQUEST_CODE
        )
      } catch (_: Throwable) {
        // Non-fatal: foreground service still runs without notification permission
      }
      false
    }

    Function("start") { title: String, subtitle: String ->
      val ctx = appContext.reactContext ?: return@Function false
      val intent = Intent(ctx, OxivDownloadService::class.java).apply {
        action = OxivDownloadService.ACTION_START
        putExtra(OxivDownloadService.EXTRA_TITLE, title)
        putExtra(OxivDownloadService.EXTRA_SUBTITLE, subtitle)
      }
      try {
        ContextCompat.startForegroundService(ctx, intent)
        true
      } catch (_: Throwable) {
        false
      }
    }

    Function("updateProgress") { title: String, subtitle: String, progress: Int, indeterminate: Boolean ->
      if (!OxivDownloadService.isRunning) {
        return@Function false
      }
      val ctx = appContext.reactContext ?: return@Function false
      val intent = Intent(ctx, OxivDownloadService::class.java).apply {
        action = OxivDownloadService.ACTION_UPDATE
        putExtra(OxivDownloadService.EXTRA_TITLE, title)
        putExtra(OxivDownloadService.EXTRA_SUBTITLE, subtitle)
        putExtra(OxivDownloadService.EXTRA_PROGRESS, progress.coerceIn(0, 100))
        putExtra(OxivDownloadService.EXTRA_INDETERMINATE, indeterminate)
      }
      try {
        ctx.startService(intent)
        true
      } catch (_: Throwable) {
        false
      }
    }

    Function("finish") { completionTitle: String?, completionSubtitle: String?, showNotification: Boolean ->
      val ctx = appContext.reactContext ?: return@Function false
      val intent = Intent(ctx, OxivDownloadService::class.java).apply {
        action = OxivDownloadService.ACTION_STOP
        putExtra(OxivDownloadService.EXTRA_SHOW_COMPLETION, showNotification)
        if (completionTitle != null) {
          putExtra(OxivDownloadService.EXTRA_COMPLETION_TITLE, completionTitle)
        }
        if (completionSubtitle != null) {
          putExtra(OxivDownloadService.EXTRA_COMPLETION_SUBTITLE, completionSubtitle)
        }
      }
      try {
        ctx.startService(intent)
        true
      } catch (_: Throwable) {
        false
      }
    }
  }
}
