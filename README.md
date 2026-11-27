# FraudShield

Mobile app that blocks fraud calls and scam messages. Built with Expo + React Native.

## What it does

- **Live protection toggle** with risk scoring for calls and SMS
- **Heuristic SMS detection** for OTP scams, KYC fraud, phishing, prize scams, and impersonation
- **OpenTrust (India)** live lookups for `+91` numbers via [opentrust.in](https://opentrust.in)
- **Community intel** seed database for known scam numbers
- **Personal blocklist** with categories and labels
- **Fraud reporting** that can auto-add numbers and optionally share to OpenTrust
- **Activity log** of every interception
- **Threat simulator** so you can demo blocking without waiting for a real scam
- **Android Call Screening** native module (custom build) to block real incoming calls

## OpenTrust setup (India)

1. Create a free API key at [opentrust.in](https://opentrust.in)
2. In the app: **Settings → OpenTrust → paste key → Save → Test connection**
3. Lookups use hashed `+91` numbers by default (privacy-friendly)
4. Optional: enable **Share reports to OpenTrust** on the Report tab

### Local cache

OpenTrust does not allow downloading their full database. FraudShield instead caches lookup results on-device:

- **Flagged numbers** → kept **30 days** for offline matching
- **Clean numbers** → kept **24 hours** so repeats don’t burn API checks
- Your own Report entries for `+91` numbers are also written into this cache

OpenTrust reports are unverified merchant observations, not legal findings.

## Marketing website

Landing page (separate repo): https://github.com/noble1819/fraudshield-website  
Live site: https://noble1819.github.io/fraudshield-website/

## Run it

```bash
cd fraudshield
npm install
npx expo start
```

Then open in Expo Go (Android/iOS) or press `w` for web.

## App map

| Tab | Purpose |
| --- | --- |
| Home | Shield status, stats, simulate incoming threat |
| Activity | Blocked call/SMS history |
| Blocklist | Add/remove numbers |
| Report | File a fraud report |
| Settings | Sensitivity and blocking rules |

## Android Call Screening (real call blocking)

A local Expo module lives in `modules/android-call-screening`:

- `FraudShieldCallScreeningService` — OS call screener
- Syncs your blocklist (exact / starts with / contains / name contains) into SharedPreferences
- Settings → **Enable Call Screening** requests `ROLE_CALL_SCREENING`

### Build & install (required — Expo Go will not work for this)

```bash
# Needs Android Studio + device/emulator
npx expo prebuild -p android
npx expo run:android
```

Then in the app: **Settings → Enable Call Screening** → accept the Android prompt.

When protection is on, matching incoming calls are rejected before they ring.

### Android SMS filter

Same native module includes `FraudShieldSmsNotificationListener`:

1. Build/install the native Android app (above)
2. **Settings → Enable SMS notification filter**
3. Turn on **Notification access** for FraudShield
4. Keep **Block fraud SMS** enabled

Scam SMS notifications are canceled when the sender matches your SMS block rules or the body hits OTP/KYC/phishing heuristics.

Limitation: without being the default SMS app, Android still stores the message in the inbox — FraudShield suppresses the alert.

### Not included yet

- iOS Call Directory + Message Filter extensions

## Stack

- Expo SDK 58
- React Navigation (tabs)
- AsyncStorage
- Reanimated + Haptics
- Space Grotesk + DM Sans
