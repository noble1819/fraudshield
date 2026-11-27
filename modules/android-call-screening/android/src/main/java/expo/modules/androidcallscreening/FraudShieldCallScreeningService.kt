package expo.modules.androidcallscreening

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import android.util.Log

/**
 * OS-bound call screener. Must respond within ~5 seconds.
 * Rules come from [BlocklistStore], synced by the React Native app.
 */
class FraudShieldCallScreeningService : CallScreeningService() {
  override fun onScreenCall(callDetails: Call.Details) {
    val allow = CallResponse.Builder().build()

    val direction = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      callDetails.callDirection
    } else {
      Call.Details.DIRECTION_INCOMING
    }

    if (direction != Call.Details.DIRECTION_INCOMING) {
      respondToCall(callDetails, allow)
      return
    }

    val number = callDetails.handle?.schemeSpecificPart
    val callerName = callDetails.callerDisplayName

    val block = try {
      BlocklistStore.shouldBlock(applicationContext, number, callerName)
    } catch (e: Exception) {
      Log.e(TAG, "Blocklist evaluation failed", e)
      false
    }

    if (block) {
      Log.i(TAG, "Blocking call from $number ($callerName)")
      respondToCall(
        callDetails,
        CallResponse.Builder()
          .setDisallowCall(true)
          .setRejectCall(true)
          .setSkipCallLog(false)
          .setSkipNotification(true)
          .build(),
      )
    } else {
      respondToCall(callDetails, allow)
    }
  }

  companion object {
    private const val TAG = "FraudShieldScreen"
  }
}
