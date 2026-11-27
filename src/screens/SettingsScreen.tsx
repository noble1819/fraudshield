import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { ToggleRow } from '../components/ToggleRow';
import { useShield } from '../context/ShieldContext';
import {
  isAndroidCallScreeningAvailable,
  isCallScreeningRoleHeld,
  isSmsNotificationListenerEnabled,
  openSmsNotificationListenerSettings,
  requestCallScreeningRole,
  syncCallScreeningRules,
} from '../services/callScreening';
import { getOpenTrustStatus, OpenTrustError } from '../services/opentrust';
import { colors, fonts, radii, spacing } from '../theme';
import { AppSettings } from '../types';

const LEVELS: AppSettings['sensitivity'][] = ['low', 'medium', 'high'];

export function SettingsScreen() {
  const {
    settings,
    blocklist,
    updateSettings,
    openTrustApiKey,
    setOpenTrustApiKey,
    openTrustStatus,
    openTrustCacheStats,
    refreshOpenTrustCacheStats,
    clearLocalOpenTrustCache,
  } = useShield();
  const [keyDraft, setKeyDraft] = useState(openTrustApiKey);
  const [testing, setTesting] = useState(false);
  const [screeningHeld, setScreeningHeld] = useState(false);
  const [screeningBusy, setScreeningBusy] = useState(false);
  const [smsListenerOn, setSmsListenerOn] = useState(false);

  const refreshScreeningStatus = useCallback(() => {
    setScreeningHeld(isCallScreeningRoleHeld());
    setSmsListenerOn(isSmsNotificationListenerEnabled());
  }, []);

  useEffect(() => {
    setKeyDraft(openTrustApiKey);
  }, [openTrustApiKey]);

  useEffect(() => {
    void refreshOpenTrustCacheStats();
    refreshScreeningStatus();
  }, [refreshOpenTrustCacheStats, refreshScreeningStatus]);

  const onSaveKey = async () => {
    await setOpenTrustApiKey(keyDraft);
    Alert.alert('Saved', 'OpenTrust API key stored on this device.');
  };

  const onTest = async () => {
    const key = keyDraft.trim() || openTrustApiKey.trim();
    if (!key) {
      Alert.alert('Missing key', 'Paste your OpenTrust API key first.');
      return;
    }
    setTesting(true);
    try {
      await setOpenTrustApiKey(key);
      const status = await getOpenTrustStatus(key);
      Alert.alert('OpenTrust connected', `Checks remaining: ${status.checksRemaining}`);
    } catch (err) {
      Alert.alert(
        'OpenTrust error',
        err instanceof OpenTrustError ? err.message : 'Could not reach OpenTrust.',
      );
    } finally {
      setTesting(false);
    }
  };

  const onEnableCallScreening = async () => {
    if (Platform.OS !== 'android') {
      Alert.alert('Android only', 'Call Screening is available on Android 10+ custom builds.');
      return;
    }
    if (!isAndroidCallScreeningAvailable()) {
      Alert.alert(
        'Native build required',
        'Expo Go cannot host CallScreeningService.\n\nRun:\nnpx expo prebuild -p android\nnpx expo run:android',
      );
      return;
    }
    setScreeningBusy(true);
    try {
      await syncCallScreeningRules(blocklist, settings);
      const granted = await requestCallScreeningRole();
      refreshScreeningStatus();
      Alert.alert(
        granted ? 'Call screening on' : 'Not enabled',
        granted
          ? 'FraudShield can now block matching incoming calls using your blocklist rules.'
          : 'Android did not grant the Call Screening role. You can try again from Settings.',
      );
    } catch (err) {
      Alert.alert(
        'Call screening error',
        err instanceof Error ? err.message : 'Could not request Call Screening role.',
      );
    } finally {
      setScreeningBusy(false);
    }
  };

  return (
    <Screen
      title="Settings"
      subtitle="Tune how aggressive FraudShield is when scoring calls and texts."
    >
      <Text style={styles.label}>Android Call Screening</Text>
      <View style={styles.cardPad}>
        <Text style={styles.help}>
          {Platform.OS === 'android'
            ? screeningHeld
              ? 'Call Screening role is active. Incoming calls are checked against your blocklist on-device.'
              : 'Install a native Android build, then enable the system Call Screening role so FraudShield can silence scam calls.'
            : 'Call Screening ships for Android. iOS needs a Call Directory extension (not in this scaffold).'}
        </Text>
        <Text style={styles.status}>
          Status:{' '}
          {Platform.OS !== 'android'
            ? 'n/a'
            : !isAndroidCallScreeningAvailable()
              ? 'module not in this binary (use expo run:android)'
              : screeningHeld
                ? 'enabled'
                : 'not enabled'}
        </Text>
        <PrimaryButton
          label={
            screeningBusy
              ? 'Requesting…'
              : screeningHeld
                ? 'Re-sync & confirm role'
                : 'Enable Call Screening'
          }
          onPress={() => void onEnableCallScreening()}
          disabled={screeningBusy || Platform.OS !== 'android'}
        />
      </View>

      <Text style={styles.label}>Android SMS Filter</Text>
      <View style={styles.cardPad}>
        <Text style={styles.help}>
          Uses Notification Access to hide scam SMS alerts (OTP/KYC/phishing patterns + SMS
          blocklist rules). This does not make FraudShield the default SMS app, so messages may
          still exist in the inbox — the notification is suppressed.
        </Text>
        <Text style={styles.status}>
          Status:{' '}
          {Platform.OS !== 'android'
            ? 'n/a'
            : !isAndroidCallScreeningAvailable()
              ? 'module not in this binary (use expo run:android)'
              : smsListenerOn
                ? settings.blockFraudSms
                  ? 'enabled'
                  : 'listener on · content filter paused in settings'
                : 'not enabled'}
        </Text>
        <PrimaryButton
          label={smsListenerOn ? 'Open notification access' : 'Enable SMS notification filter'}
          onPress={() => {
            if (Platform.OS !== 'android') {
              Alert.alert('Android only', 'SMS notification filtering is Android-only for now.');
              return;
            }
            if (!isAndroidCallScreeningAvailable()) {
              Alert.alert(
                'Native build required',
                'Run:\nnpx expo prebuild -p android\nnpx expo run:android',
              );
              return;
            }
            void syncCallScreeningRules(blocklist, settings);
            try {
              openSmsNotificationListenerSettings();
              Alert.alert(
                'Turn on FraudShield',
                'In the next screen, enable notification access for FraudShield, then return here.',
              );
              setTimeout(() => refreshScreeningStatus(), 1500);
            } catch (err) {
              Alert.alert(
                'SMS filter error',
                err instanceof Error ? err.message : 'Could not open notification settings.',
              );
            }
          }}
          disabled={Platform.OS !== 'android'}
        />
      </View>

      <View style={[styles.card, { marginTop: spacing.lg }]}>
        <ToggleRow
          title="Protection"
          subtitle="Master switch for all blocking rules."
          value={settings.protectionEnabled}
          onChange={(v) => void updateSettings({ protectionEnabled: v })}
        />
        <ToggleRow
          title="Block fraud SMS"
          subtitle="Score message content for OTP, KYC, and phishing patterns."
          value={settings.blockFraudSms}
          onChange={(v) => void updateSettings({ blockFraudSms: v })}
        />
        <ToggleRow
          title="Block private numbers"
          subtitle="Silence hidden caller ID."
          value={settings.blockPrivateNumbers}
          onChange={(v) => void updateSettings({ blockPrivateNumbers: v })}
        />
        <ToggleRow
          title="Strict unknown callers"
          subtitle="On high sensitivity, unrecognized callers are blocked."
          value={settings.blockUnknownCallers}
          onChange={(v) => void updateSettings({ blockUnknownCallers: v })}
        />
        <ToggleRow
          title="Local community seed"
          subtitle="Use the built-in demo scam-number list."
          value={settings.communityIntel}
          onChange={(v) => void updateSettings({ communityIntel: v })}
        />
      </View>

      <Text style={styles.label}>OpenTrust (India)</Text>
      <View style={styles.cardPad}>
        <ToggleRow
          title="OpenTrust lookups"
          subtitle="Check +91 numbers against the open Indian merchant fraud registry."
          value={settings.openTrustEnabled}
          onChange={(v) => void updateSettings({ openTrustEnabled: v })}
        />
        <ToggleRow
          title="Hash numbers"
          subtitle="Send SHA-256 of +91… instead of the raw phone number."
          value={settings.openTrustHashNumbers}
          onChange={(v) => void updateSettings({ openTrustHashNumbers: v })}
        />
        <ToggleRow
          title="Share reports to OpenTrust"
          subtitle="When you report an Indian number, also submit it to OpenTrust."
          value={settings.shareReportsToOpenTrust}
          onChange={(v) => void updateSettings({ shareReportsToOpenTrust: v })}
        />

        <Text style={styles.fieldLabel}>API key</Text>
        <TextInput
          value={keyDraft}
          onChangeText={setKeyDraft}
          placeholder="ot_live_…"
          placeholderTextColor={colors.mist}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          style={styles.input}
        />
        <Text style={styles.help}>
          Create a free key at opentrust.in. Reports there are unverified merchant observations, not
          convictions.
        </Text>
        {openTrustStatus ? <Text style={styles.status}>{openTrustStatus}</Text> : null}
        <PrimaryButton label="Save API key" onPress={() => void onSaveKey()} />
        <PrimaryButton
          label={testing ? 'Testing…' : 'Test connection'}
          variant="ghost"
          disabled={testing}
          onPress={() => void onTest()}
          style={{ marginTop: spacing.sm }}
        />

        <Text style={styles.fieldLabel}>Local cache</Text>
        <Text style={styles.help}>
          Flagged numbers stay on-device for 30 days; clean lookups for 24 hours. Repeat checks use
          this cache first so you don’t spend OpenTrust checks. Cache:{' '}
          {openTrustCacheStats.positives} flagged · {openTrustCacheStats.negatives} clean ·{' '}
          {openTrustCacheStats.total} total.
        </Text>
        <PrimaryButton
          label="Clear local OpenTrust cache"
          variant="ghost"
          onPress={() => {
            Alert.alert('Clear cache?', 'Cached OpenTrust results will be removed from this device.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Clear',
                style: 'destructive',
                onPress: () => void clearLocalOpenTrustCache(),
              },
            ]);
          }}
        />
      </View>

      <Text style={styles.label}>Sensitivity</Text>
      <View style={styles.levels}>
        {LEVELS.map((level) => (
          <Pressable
            key={level}
            onPress={() => void updateSettings({ sensitivity: level })}
            style={[styles.level, settings.sensitivity === level && styles.levelOn]}
          >
            <Text style={[styles.levelText, settings.sensitivity === level && styles.levelTextOn]}>
              {level}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.note}>
        <Text style={styles.noteTitle}>Device permissions</Text>
        <Text style={styles.noteCopy}>
          Call Screening + SMS notification filtering live in modules/android-call-screening. Build
          with expo prebuild + expo run:android, then enable both permissions above. iOS Call
          Directory / Message Filter are not included yet.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.inkElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.lg,
  },
  cardPad: {
    backgroundColor: colors.inkElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  label: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    color: colors.foam,
  },
  fieldLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    fontFamily: fonts.bodyMed,
    fontSize: 13,
    color: colors.mist,
  },
  input: {
    backgroundColor: colors.inkSoft,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.foam,
    fontFamily: fonts.body,
    fontSize: 15,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  help: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.mist,
    lineHeight: 18,
  },
  status: {
    marginBottom: spacing.sm,
    fontFamily: fonts.bodyMed,
    fontSize: 12,
    color: colors.signal,
  },
  levels: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  level: {
    flex: 1,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: colors.inkElevated,
  },
  levelOn: {
    borderColor: colors.signal,
    backgroundColor: 'rgba(46,230,166,0.12)',
  },
  levelText: {
    fontFamily: fonts.bodyMed,
    textTransform: 'capitalize',
    color: colors.mist,
  },
  levelTextOn: {
    color: colors.signal,
  },
  note: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.inkElevated,
  },
  noteTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: colors.foam,
  },
  noteCopy: {
    marginTop: spacing.sm,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.mist,
    lineHeight: 20,
  },
});
