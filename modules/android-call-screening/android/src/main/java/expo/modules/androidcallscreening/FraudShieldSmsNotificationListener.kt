package expo.modules.androidcallscreening

import android.app.Notification
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log

/**
 * Hides scam SMS notifications by canceling them when sender/body match FraudShield rules.
 *
 * Note: Android only lets the default SMS app fully delete messages from the inbox.
 * This listener filters the alert layer — the practical approach for a non-default SMS app.
 */
class FraudShieldSmsNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    if (!isMessagingPackage(sbn.packageName)) return

    val extras = sbn.notification.extras
    val title = extras?.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val text = buildBody(extras)

    if (title.isBlank() && text.isBlank()) return

    val decision = try {
      BlocklistStore.shouldBlockSms(applicationContext, title, text)
    } catch (e: Exception) {
      Log.e(TAG, "SMS evaluation failed", e)
      return
    }

    if (decision.shouldBlock) {
      Log.i(TAG, "Filtering SMS notification from=$title reason=${decision.reason}")
      try {
        cancelNotification(sbn.key)
      } catch (e: Exception) {
        Log.e(TAG, "Failed to cancel SMS notification", e)
      }
    }
  }

  private fun buildBody(extras: android.os.Bundle?): String {
    if (extras == null) return ""
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
    val big = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()
    if (big.isNotBlank()) return big
    val lines = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
      extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
        ?.joinToString(" ") { it?.toString().orEmpty() }
        .orEmpty()
    } else {
      ""
    }
    return when {
      text.isNotBlank() -> text
      lines.isNotBlank() -> lines
      else -> ""
    }
  }

  private fun isMessagingPackage(packageName: String?): Boolean {
    if (packageName.isNullOrBlank()) return false
    val p = packageName.lowercase()
    return p in MESSAGING_PACKAGES ||
      p.contains("messaging") ||
      p.contains(".mms") ||
      p.endsWith(".sms")
  }

  companion object {
    private const val TAG = "FraudShieldSms"

    private val MESSAGING_PACKAGES = setOf(
      "com.google.android.apps.messaging",
      "com.android.mms",
      "com.samsung.android.messaging",
      "com.samsung.android.messaging.ui",
      "com.google.android.apps.dynamite", // rarely
      "com.android.messaging",
      "com.oneplus.mms",
      "com.miui.sms",
      "com.xiaomi.mms",
      "com.coloros.mms",
      "com.oplus.mms",
      "com.huawei.message",
      "com.android.mms.service",
    )
  }
}
