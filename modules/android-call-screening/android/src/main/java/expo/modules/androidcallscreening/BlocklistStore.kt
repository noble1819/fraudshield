package expo.modules.androidcallscreening

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.regex.Pattern

/**
 * SharedPreferences-backed rules for call screening + SMS notification filtering.
 */
object BlocklistStore {
  private const val PREFS = "fraudshield_call_screening"
  private const val KEY_RULES = "rules_json"
  private const val KEY_PROTECTION = "protection_enabled"
  private const val KEY_BLOCK_PRIVATE = "block_private_numbers"
  private const val KEY_BLOCK_FRAUD_SMS = "block_fraud_sms"
  private const val KEY_LAST_BLOCKED = "last_blocked_json"
  private const val KEY_LAST_BLOCKED_SMS = "last_blocked_sms_json"

  data class Rule(
    val number: String,
    val label: String,
    val matchMode: String,
    val applyTo: String,
  )

  data class SmsDecision(
    val shouldBlock: Boolean,
    val reason: String,
  )

  private data class SmsPattern(val regex: Pattern, val label: String, val weight: Int)

  private val SMS_PATTERNS = listOf(
    SmsPattern(
      Pattern.compile("\\b(otp|one[- ]time|verification code)\\b.*\\b(share|send|forward|tell)\\b", Pattern.CASE_INSENSITIVE),
      "Asks to share OTP",
      45,
    ),
    SmsPattern(
      Pattern.compile("\\b(account|bank|upi)\\b.*\\b(blocked|suspend|frozen|verify)\\b", Pattern.CASE_INSENSITIVE),
      "Fake account lock urgency",
      38,
    ),
    SmsPattern(
      Pattern.compile("\\b(kyc|know your customer)\\b.*\\b(update|expire|fail)\\b", Pattern.CASE_INSENSITIVE),
      "Fake KYC deadline",
      40,
    ),
    SmsPattern(
      Pattern.compile("\\b(won|winner|prize|lottery|congrat)\\b.*\\b(claim|fee|tax|click)\\b", Pattern.CASE_INSENSITIVE),
      "Prize claim bait",
      36,
    ),
    SmsPattern(
      Pattern.compile("\\b(loan|credit)\\b.*\\b(approved|instant|pre[- ]?approved)\\b", Pattern.CASE_INSENSITIVE),
      "Unsolicited loan offer",
      28,
    ),
    SmsPattern(
      Pattern.compile("\\b(bit\\.ly|tinyurl|t\\.co)/\\w+", Pattern.CASE_INSENSITIVE),
      "Shortened suspicious link",
      18,
    ),
    SmsPattern(
      Pattern.compile("\\b(police|income tax|customs|ed)\\b.*\\b(warrant|arrest|case)\\b", Pattern.CASE_INSENSITIVE),
      "Authority impersonation",
      42,
    ),
  )

  fun sync(
    context: Context,
    rulesJson: String,
    protectionEnabled: Boolean,
    blockPrivateNumbers: Boolean,
    blockFraudSms: Boolean,
  ) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_RULES, rulesJson)
      .putBoolean(KEY_PROTECTION, protectionEnabled)
      .putBoolean(KEY_BLOCK_PRIVATE, blockPrivateNumbers)
      .putBoolean(KEY_BLOCK_FRAUD_SMS, blockFraudSms)
      .apply()
  }

  fun isProtectionEnabled(context: Context): Boolean {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getBoolean(KEY_PROTECTION, true)
  }

  fun shouldBlockPrivate(context: Context): Boolean {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getBoolean(KEY_BLOCK_PRIVATE, true)
  }

  fun isFraudSmsEnabled(context: Context): Boolean {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getBoolean(KEY_BLOCK_FRAUD_SMS, true)
  }

  fun loadRules(context: Context): List<Rule> {
    val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getString(KEY_RULES, "[]") ?: "[]"
    return try {
      val arr = JSONArray(raw)
      buildList {
        for (i in 0 until arr.length()) {
          val obj = arr.getJSONObject(i)
          add(
            Rule(
              number = obj.optString("number"),
              label = obj.optString("label", "Blocked"),
              matchMode = obj.optString("matchMode", "exact"),
              applyTo = obj.optString("applyTo", "all"),
            )
          )
        }
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun recordBlocked(
    context: Context,
    number: String,
    label: String,
    matchMode: String,
    channel: String = "call",
    preview: String? = null,
  ) {
    val payload = JSONObject()
      .put("number", number)
      .put("label", label)
      .put("matchMode", matchMode)
      .put("channel", channel)
      .put("preview", preview)
      .put("timestamp", System.currentTimeMillis())
      .toString()
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
    prefs.putString(KEY_LAST_BLOCKED, payload)
    if (channel == "sms") {
      prefs.putString(KEY_LAST_BLOCKED_SMS, payload)
    }
    prefs.apply()
  }

  fun getLastBlocked(context: Context): String? {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getString(KEY_LAST_BLOCKED, null)
  }

  fun getLastBlockedSms(context: Context): String? {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getString(KEY_LAST_BLOCKED_SMS, null)
  }

  fun shouldBlock(context: Context, incomingNumber: String?, callerName: String?): Boolean {
    if (!isProtectionEnabled(context)) return false

    val number = normalize(incomingNumber.orEmpty())
    if (number.isEmpty() || number.equals("private", true) || number.equals("unknown", true)) {
      return shouldBlockPrivate(context)
    }

    for (rule in loadRules(context)) {
      if (!appliesToCalls(rule.applyTo)) continue
      if (matches(rule, number, callerName)) {
        recordBlocked(context, number, rule.label, rule.matchMode, "call")
        return true
      }
    }
    return false
  }

  fun shouldBlockSms(context: Context, sender: String?, body: String?): SmsDecision {
    if (!isProtectionEnabled(context) || !isFraudSmsEnabled(context)) {
      return SmsDecision(false, "disabled")
    }

    val number = normalize(sender.orEmpty())
    val text = body.orEmpty()
    val senderName = sender.orEmpty()

    for (rule in loadRules(context)) {
      if (!appliesToSms(rule.applyTo)) continue
      if (matches(rule, number, senderName)) {
        recordBlocked(context, number.ifBlank { senderName }, rule.label, rule.matchMode, "sms", text)
        return SmsDecision(true, "blocklist:${rule.matchMode}")
      }
    }

    var score = 0
    val hits = mutableListOf<String>()
    for (pattern in SMS_PATTERNS) {
      if (pattern.regex.matcher(text).find()) {
        score += pattern.weight
        hits.add(pattern.label)
      }
    }

    // Medium sensitivity threshold (~45) matches JS detector default.
    if (score >= 45) {
      val reason = hits.firstOrNull() ?: "sms_heuristic"
      recordBlocked(context, number.ifBlank { "unknown" }, reason, "heuristic", "sms", text)
      return SmsDecision(true, reason)
    }

    return SmsDecision(false, "allow")
  }

  private fun appliesToCalls(applyTo: String): Boolean {
    return applyTo == "all" || applyTo == "call"
  }

  private fun appliesToSms(applyTo: String): Boolean {
    return applyTo == "all" || applyTo == "sms"
  }

  private fun matches(rule: Rule, incoming: String, callerName: String?): Boolean {
    val mode = rule.matchMode.ifBlank { "exact" }
    val needle = normalize(rule.number)
    val needleDigits = digitsOnly(needle)
    val hayDigits = digitsOnly(incoming)

    return when (mode) {
      "name_contains" -> {
        val text = rule.number.trim().lowercase()
        val name = callerName?.trim()?.lowercase().orEmpty()
        text.length >= 2 && name.contains(text)
      }
      "starts_with" -> {
        needleDigits.length >= 2 && (
          incoming.startsWith(needle) || hayDigits.startsWith(needleDigits)
          )
      }
      "contains" -> {
        needleDigits.length >= 2 && (
          incoming.contains(needle) || hayDigits.contains(needleDigits)
          )
      }
      else -> {
        incoming == needle || (needleDigits.isNotEmpty() && hayDigits == needleDigits)
      }
    }
  }

  private fun normalize(raw: String): String {
    return raw.replace(Regex("[\\s()-]"), "").trim()
  }

  private fun digitsOnly(raw: String): String {
    return raw.replace(Regex("\\D"), "")
  }
}
