import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { ToggleRow } from '../components/ToggleRow';
import { useShield } from '../context/ShieldContext';
import { categoryLabels, colors, fonts, radii, spacing } from '../theme';
import { Channel, ThreatCategory } from '../types';

const CATEGORIES: ThreatCategory[] = [
  'otp_scam',
  'phishing',
  'loan_scam',
  'kyc_fraud',
  'prize_scam',
  'impersonation',
  'spam',
  'unknown',
];

export function ReportScreen() {
  const { submitReport, reports } = useShield();
  const [number, setNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [channel, setChannel] = useState<Channel>('call');
  const [category, setCategory] = useState<ThreatCategory>('otp_scam');
  const [alsoBlock, setAlsoBlock] = useState(true);

  const onSubmit = async () => {
    if (!number.trim()) {
      Alert.alert('Missing number', 'Add the fraud phone number first.');
      return;
    }
    const result = await submitReport({
      number: number.trim(),
      channel,
      category,
      notes: notes.trim(),
      alsoBlock,
    });
    setNumber('');
    setNotes('');
    const parts = [
      alsoBlock ? 'Number added to your blocklist.' : 'Saved locally.',
      result.openTrustShared ? 'Also shared to OpenTrust.' : null,
      result.openTrustError ? `OpenTrust: ${result.openTrustError}` : null,
    ].filter(Boolean);
    Alert.alert('Report filed', parts.join('\n'));
  };

  return (
    <Screen
      title="Report fraud"
      subtitle="Flag a scam number so it can be blocked for you and scored for others."
    >
      <View style={styles.card}>
        <TextInput
          value={number}
          onChangeText={setNumber}
          placeholder="Fraud phone number"
          placeholderTextColor={colors.mist}
          keyboardType="phone-pad"
          style={styles.input}
        />

        <View style={styles.row}>
          {(['call', 'sms'] as Channel[]).map((c) => (
            <Pressable
              key={c}
              onPress={() => setChannel(c)}
              style={[styles.seg, channel === c && styles.segOn]}
            >
              <Text style={[styles.segText, channel === c && styles.segTextOn]}>
                {c === 'call' ? 'Call' : 'Message'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.chips}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c}
              onPress={() => setCategory(c)}
              style={[styles.chip, category === c && styles.chipOn]}
            >
              <Text style={[styles.chipText, category === c && styles.chipTextOn]}>
                {categoryLabels[c]}
              </Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="What happened? (optional)"
          placeholderTextColor={colors.mist}
          multiline
          style={[styles.input, styles.notes]}
        />

        <ToggleRow
          title="Also block this number"
          subtitle="Add it to your personal blocklist immediately."
          value={alsoBlock}
          onChange={setAlsoBlock}
        />

        <PrimaryButton label="Submit report" onPress={() => void onSubmit()} />
      </View>

      <Text style={styles.section}>Your recent reports ({reports.length})</Text>
      {reports.slice(0, 5).map((r) => (
        <View key={r.id} style={styles.report}>
          <Text style={styles.reportNumber}>{r.number}</Text>
          <Text style={styles.reportMeta}>
            {r.channel.toUpperCase()} · {categoryLabels[r.category]}
          </Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.inkElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.lg,
    gap: spacing.sm,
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
  notes: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  seg: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  segOn: {
    borderColor: colors.signal,
    backgroundColor: 'rgba(46,230,166,0.12)',
  },
  segText: {
    fontFamily: fonts.bodyMed,
    color: colors.mist,
  },
  segTextOn: {
    color: colors.signal,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipOn: {
    borderColor: colors.signal,
    backgroundColor: 'rgba(46,230,166,0.12)',
  },
  chipText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.mist,
  },
  chipTextOn: {
    color: colors.signal,
  },
  section: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    color: colors.foam,
  },
  report: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  reportNumber: {
    fontFamily: fonts.bodyBold,
    color: colors.foam,
  },
  reportMeta: {
    marginTop: 2,
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.mist,
  },
});
