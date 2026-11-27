import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { ShieldMark } from '../components/ShieldMark';
import { StatChip } from '../components/StatChip';
import { useShield } from '../context/ShieldContext';
import { categoryLabels, colors, fonts, radii, spacing } from '../theme';

export function HomeScreen() {
  const {
    settings,
    updateSettings,
    simulateIncoming,
    lastSimulation,
    blockedToday,
    blockedCalls,
    blockedSms,
    blocklist,
    openTrustStatus,
  } = useShield();
  const [busy, setBusy] = useState(false);

  const onToggle = async () => {
    await updateSettings({ protectionEnabled: !settings.protectionEnabled });
    await Haptics.notificationAsync(
      settings.protectionEnabled
        ? Haptics.NotificationFeedbackType.Warning
        : Haptics.NotificationFeedbackType.Success,
    );
  };

  const onSimulate = async () => {
    setBusy(true);
    const entry = await simulateIncoming();
    setBusy(false);
    if (entry) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Threat blocked',
        `${entry.channel === 'call' ? 'Call' : 'Message'} from ${entry.number}\n${categoryLabels[entry.category]} · risk ${entry.riskScore}${entry.reason === 'opentrust' ? '\nSource: OpenTrust' : ''}`,
      );
    } else {
      Alert.alert('Allowed through', 'This sample did not meet the current block threshold.');
    }
  };

  const protected_ = settings.protectionEnabled;

  return (
    <Screen
      title={protected_ ? 'You are covered' : 'Protection stopped'}
      subtitle={
        protected_
          ? 'Fraud calls and scam texts are filtered against your rules and community intel.'
          : 'Shield is off. Scam calls and messages can reach you again.'
      }
    >
      {!protected_ ? (
        <View style={styles.threatBanner}>
          <Text style={styles.threatTitle}>You may go under threat</Text>
          <Text style={styles.threatCopy}>
            Fraudsters can call or text you while protection is stopped. Turn it back on now.
          </Text>
        </View>
      ) : null}

      <View style={styles.hero}>
        <ShieldMark active={protected_} />
        <Text style={[styles.status, !protected_ && styles.statusDanger]}>
          {protected_ ? 'LIVE SHIELD' : 'STOPPED · AT RISK'}
        </Text>
      </View>

      <View style={styles.stats}>
        <StatChip label="Blocked today" value={blockedToday} />
        <StatChip label="Calls stopped" value={blockedCalls} accent={colors.info} />
        <StatChip label="SMS stopped" value={blockedSms} accent={colors.warn} />
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Quick controls</Text>
        <PrimaryButton
          label={protected_ ? 'Pause protection' : 'Enable protection'}
          onPress={onToggle}
          variant={protected_ ? 'ghost' : 'danger'}
        />
        <PrimaryButton
          label={busy ? 'Scanning…' : 'Simulate incoming threat'}
          onPress={onSimulate}
          disabled={busy || !protected_}
          style={{ marginTop: spacing.sm }}
        />
        <Text style={styles.hint}>
          Demo mode walks through sample scam calls and messages using your live settings.
          Blocklist size: {blocklist.length}. Indian +91 numbers also check OpenTrust when enabled.
        </Text>
        {openTrustStatus ? <Text style={styles.openTrustStatus}>{openTrustStatus}</Text> : null}
      </View>

      {lastSimulation ? (
        <View style={styles.last}>
          <Text style={styles.lastLabel}>Last interception</Text>
          <Text style={styles.lastNumber}>{lastSimulation.number}</Text>
          <Text style={styles.lastMeta}>
            {lastSimulation.channel.toUpperCase()} · {categoryLabels[lastSimulation.category]} ·
            score {lastSimulation.riskScore}
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  threatBanner: {
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.alert,
    backgroundColor: 'rgba(255,107,74,0.14)',
  },
  threatTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.alert,
    letterSpacing: -0.3,
  },
  threatCopy: {
    marginTop: 6,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.foam,
    lineHeight: 20,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  status: {
    marginTop: spacing.md,
    fontFamily: fonts.displayMed,
    fontSize: 12,
    letterSpacing: 3,
    color: colors.signal,
  },
  statusDanger: {
    color: colors.alert,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  panel: {
    backgroundColor: colors.inkElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
  },
  panelTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    color: colors.foam,
    marginBottom: spacing.md,
  },
  hint: {
    marginTop: spacing.md,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.mist,
    lineHeight: 18,
  },
  openTrustStatus: {
    marginTop: spacing.sm,
    fontFamily: fonts.bodyMed,
    fontSize: 12,
    color: colors.info,
  },
  last: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.signalDim,
    backgroundColor: 'rgba(46,230,166,0.08)',
  },
  lastLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.mist,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  lastNumber: {
    marginTop: 6,
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.foam,
  },
  lastMeta: {
    marginTop: 4,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.signal,
  },
});
