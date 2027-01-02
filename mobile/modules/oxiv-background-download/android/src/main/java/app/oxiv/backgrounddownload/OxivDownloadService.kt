package app.oxiv.backgrounddownload

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * Lightweight Android Foreground Service (`dataSync`) that keeps Oxiv's process
 * and active OkHttp download streams alive when the user leaves the app or locks
 * the screen, while displaying a clean monochrome progress notification.
 */
class OxivDownloadService : Service() {
  companion object {
    const val ACTION_START = "app.oxiv.backgrounddownload.ACTION_START"
    const val ACTION_UPDATE = "app.oxiv.backgrounddownload.ACTION_UPDATE"
    const val ACTION_STOP = "app.oxiv.backgrounddownload.ACTION_STOP"

    const val EXTRA_TITLE = "title"
    const val EXTRA_SUBTITLE = "subtitle"
    const val EXTRA_PROGRESS = "progress"
    const val EXTRA_INDETERMINATE = "indeterminate"
    const val EXTRA_COMPLETION_TITLE = "completionTitle"
    const val EXTRA_COMPLETION_SUBTITLE = "completionSubtitle"
    const val EXTRA_SHOW_COMPLETION = "showCompletion"

    private const val PROGRESS_CHANNEL_ID = "oxiv_download_progress"
    private const val COMPLETE_CHANNEL_ID = "oxiv_download_complete"
    private const val PROGRESS_NOTIFICATION_ID = 41001
    private const val COMPLETE_NOTIFICATION_ID = 41002
    private const val WAKE_LOCK_TIMEOUT_MS = 15L * 60L * 1000L

    @Volatile
    var isRunning: Boolean = false
      private set
  }

  private var wakeLock: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    ensureNotificationChannels()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_START -> {
        val title = intent.getStringExtra(EXTRA_TITLE).orEmpty().ifBlank { "Oxiv" }
        val subtitle = intent.getStringExtra(EXTRA_SUBTITLE).orEmpty().ifBlank { "Downloading..." }
        val notification = buildProgressNotification(
          title = title,
          subtitle = subtitle,
          progress = 0,
          indeterminate = true
        )
        try {
          val serviceType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
          } else {
            0
          }
          ServiceCompat.startForeground(this, PROGRESS_NOTIFICATION_ID, notification, serviceType)
          isRunning = true
          acquireWakeLock()
        } catch (_: Throwable) {
          isRunning = false
          stopSelf()
        }
      }

      ACTION_UPDATE -> {
        if (!isRunning) {
          return START_NOT_STICKY
        }
        val title = intent.getStringExtra(EXTRA_TITLE).orEmpty().ifBlank { "Oxiv" }
        val subtitle = intent.getStringExtra(EXTRA_SUBTITLE).orEmpty()
        val progress = intent.getIntExtra(EXTRA_PROGRESS, 0).coerceIn(0, 100)
        val indeterminate = intent.getBooleanExtra(EXTRA_INDETERMINATE, false)
        val notification = buildProgressNotification(
          title = title,
          subtitle = subtitle,
          progress = progress,
          indeterminate = indeterminate
        )
        try {
          val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
          nm.notify(PROGRESS_NOTIFICATION_ID, notification)
        } catch (_: Throwable) {
          // Ignore notification update errors if notifications are revoked
        }
      }

      ACTION_STOP -> {
        val showCompletion = intent.getBooleanExtra(EXTRA_SHOW_COMPLETION, false)
        val completionTitle = intent.getStringExtra(EXTRA_COMPLETION_TITLE)
        val completionSubtitle = intent.getStringExtra(EXTRA_COMPLETION_SUBTITLE)

        isRunning = false
        releaseWakeLock()
        try {
          ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        } catch (_: Throwable) {
          // Ignore
        }

        if (showCompletion && !completionTitle.isNullOrBlank()) {
          postCompletionNotification(completionTitle, completionSubtitle.orEmpty())
        }

        stopSelf()
      }
    }

    return START_NOT_STICKY
  }

  override fun onDestroy() {
    isRunning = false
    releaseWakeLock()
    super.onDestroy()
  }

  private fun acquireWakeLock() {
    try {
      val existing = wakeLock
      if (existing != null && existing.isHeld) {
        return
      }
      val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
      val lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Oxiv::BackgroundDownload")
      lock.setReferenceCounted(false)
      lock.acquire(WAKE_LOCK_TIMEOUT_MS)
      wakeLock = lock
    } catch (_: Throwable) {
      // Non-fatal if WakeLock cannot be acquired
    }
  }

  private fun releaseWakeLock() {
    try {
      val lock = wakeLock
      if (lock != null && lock.isHeld) {
        lock.release()
      }
    } catch (_: Throwable) {
      // Ignore
    } finally {
      wakeLock = null
    }
  }

  private fun ensureNotificationChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val progressChannel = NotificationChannel(
      PROGRESS_CHANNEL_ID,
      "Active Downloads",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Shows progress while Oxiv downloads media in the background."
      setShowBadge(false)
      enableVibration(false)
      setSound(null, null)
    }
    nm.createNotificationChannel(progressChannel)

    val completeChannel = NotificationChannel(
      COMPLETE_CHANNEL_ID,
      "Completed Downloads",
      NotificationManager.IMPORTANCE_DEFAULT
    ).apply {
      description = "Notifies when background media downloads finish saving to your gallery."
      setShowBadge(false)
    }
    nm.createNotificationChannel(completeChannel)
  }

  private fun createOpenAppPendingIntent(): PendingIntent? {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName) ?: return null
    launchIntent.flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    return PendingIntent.getActivity(this, 0, launchIntent, flags)
  }

  private fun buildProgressNotification(
    title: String,
    subtitle: String,
    progress: Int,
    indeterminate: Boolean
  ): Notification {
    val builder = NotificationCompat.Builder(this, PROGRESS_CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(title)
      .setContentText(subtitle)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setProgress(100, progress, indeterminate)

    createOpenAppPendingIntent()?.let { builder.setContentIntent(it) }
    return builder.build()
  }

  private fun postCompletionNotification(title: String, subtitle: String) {
    try {
      val builder = NotificationCompat.Builder(this, COMPLETE_CHANNEL_ID)
        .setSmallIcon(android.R.drawable.stat_sys_download_done)
        .setContentTitle(title)
        .setContentText(subtitle)
        .setAutoCancel(true)
        .setPriority(NotificationCompat.PRIORITY_DEFAULT)

      createOpenAppPendingIntent()?.let { builder.setContentIntent(it) }
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      nm.notify(COMPLETE_NOTIFICATION_ID, builder.build())
    } catch (_: Throwable) {
      // Ignore if notification permission is not granted
    }
  }
}
