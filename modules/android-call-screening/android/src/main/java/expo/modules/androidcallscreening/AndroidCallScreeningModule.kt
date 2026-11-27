package expo.modules.androidcallscreening

import android.app.Activity
import android.app.role.RoleManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AndroidCallScreeningModule : Module() {
  private var rolePromise: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("AndroidCallScreening")

    Function("isAvailable") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
    }

    Function("isCallScreeningRoleHeld") {
      val context = appContext.reactContext ?: return@Function false
      isRoleHeld(context)
    }

    Function("isSmsNotificationListenerEnabled") {
      val context = appContext.reactContext ?: return@Function false
      isNotificationListenerEnabled(context)
    }

    AsyncFunction("requestCallScreeningRole") { promise: Promise ->
      val activity = appContext.currentActivity ?: run {
        promise.reject("E_NO_ACTIVITY", "No foreground activity to request call screening role", null)
        return@AsyncFunction
      }

      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        promise.reject("E_UNSUPPORTED", "Call screening role requires Android 10+", null)
        return@AsyncFunction
      }

      val roleManager = activity.getSystemService(RoleManager::class.java)
        ?: run {
          promise.reject("E_NO_ROLE_MANAGER", "RoleManager unavailable", null)
          return@AsyncFunction
        }

      if (!roleManager.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
        promise.reject("E_ROLE_UNAVAILABLE", "Call screening role is not available on this device", null)
        return@AsyncFunction
      }

      if (roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
        promise.resolve(true)
        return@AsyncFunction
      }

      rolePromise = promise
      val intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING)
      activity.startActivityForResult(intent, REQUEST_ROLE)
    }

    Function("openSmsNotificationListenerSettings") {
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
      activity.startActivity(intent)
      true
    }

    AsyncFunction("syncBlocklist") {
        rulesJson: String,
        protectionEnabled: Boolean,
        blockPrivateNumbers: Boolean,
        blockFraudSms: Boolean,
      ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      BlocklistStore.sync(
        context,
        rulesJson,
        protectionEnabled,
        blockPrivateNumbers,
        blockFraudSms,
      )
      true
    }

    Function("getLastBlockedJson") {
      val context = appContext.reactContext ?: return@Function null
      BlocklistStore.getLastBlocked(context)
    }

    Function("getLastBlockedSmsJson") {
      val context = appContext.reactContext ?: return@Function null
      BlocklistStore.getLastBlockedSms(context)
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_ROLE) return@OnActivityResult
      val held = payload.resultCode == Activity.RESULT_OK
      rolePromise?.resolve(held)
      rolePromise = null
    }
  }

  private fun isRoleHeld(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false
    val roleManager = context.getSystemService(RoleManager::class.java) ?: return false
    return roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
  }

  private fun isNotificationListenerEnabled(context: Context): Boolean {
    val flat = Settings.Secure.getString(
      context.contentResolver,
      "enabled_notification_listeners",
    ) ?: return false
    val expected = ComponentName(context, FraudShieldSmsNotificationListener::class.java)
    return flat.split(":").any { entry ->
      ComponentName.unflattenFromString(entry)?.equals(expected) == true ||
        entry.contains(context.packageName)
    }
  }

  companion object {
    private const val REQUEST_ROLE = 9911
  }
}
