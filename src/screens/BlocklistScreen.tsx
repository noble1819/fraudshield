import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { useShield } from '../context/ShieldContext';
import { categoryLabels, colors, fonts, radii, spacing } from '../theme';
import { BlockApplyTo, BlockMatchMode, ThreatCategory } from '../types';

const CATEGORIES: ThreatCategory[] = [
  'otp_scam',
  'phishing',
  'loan_scam',
  'kyc_fraud',
  'prize_scam',
  'impersonation',
  'spam',
];

const MATCH_MODES: Array<{ id: BlockMatchMode; label: string; hint: string }> = [
  { id: 'exact', label: 'Exact', hint: 'Block this full number only' },
  { id: 'starts_with', label: 'Starts with', hint: 'Block numbers that begin with this' },
  { id: 'contains', label: 'Number contains', hint: 'Block numbers that include this digit sequence' },
  {
    id: 'name_contains',
    label: 'Name contains',
    hint: 'Block when caller/SMS name includes text like “loan” or “bank”',
  },
];

const APPLY_TO: Array<{ id: BlockApplyTo; label: string }> = [
  { id: 'call', label: 'Calls' },
  { id: 'sms', label: 'SMS' },
  { id: 'all', label: 'Both' },
];

function matchLabel(mode?: BlockMatchMode) {
  if (mode === 'starts_with') return 'starts with';
  if (mode === 'contains') return 'number contains';
  if (mode === 'name_contains') return 'name contains';
  return 'exact';
}

function applyLabel(applyTo?: BlockApplyTo) {
  if (applyTo === 'call') return 'calls';
  if (applyTo === 'sms') return 'SMS';
  return 'calls & SMS';
}

export function BlocklistScreen() {
  const { blocklist, addToBlocklist, removeFromBlocklist } = useShield();
  const [number, setNumber] = useState('');
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<ThreatCategory>('spam');
  const [matchMode, setMatchMode] = useState<BlockMatchMode>('exact');
  const [applyTo, setApplyTo] = useState<BlockApplyTo>('call');

  const onAdd = async () => {
    const trimmed = number.trim();
    if (!trimmed) {
      Alert.alert(
        'Pattern required',
        matchMode === 'exact'
          ? 'Enter a phone number to block.'
          : 'Enter the digits to match (e.g. 140 or 1800).',
      );
      return;
    }
    if (matchMode === 'name_contains' && trimmed.length < 2) {
      Alert.alert('Too short', 'Use at least 2 characters for a name rule (e.g. loan).');
      return;
    }
    if (
      matchMode !== 'exact' &&
      matchMode !== 'name_contains' &&
      trimmed.replace(/\D/g, '').length < 2
    ) {
      Alert.alert('Too short', 'Use at least 2 digits for starts-with or number-contains rules.');
      return;
    }

    const defaultLabel =
      matchMode === 'exact'
        ? 'Blocked number'
        : matchMode === 'starts_with'
          ? `Starts with ${trimmed}`
          : matchMode === 'name_contains'
            ? `Name contains “${trimmed}”`
            : `Number contains ${trimmed}`;

    await addToBlocklist({
      number: trimmed,
      label: label.trim() || defaultLabel,
      category,
      source: 'manual',
      matchMode,
      applyTo: matchMode === 'exact' ? 'all' : applyTo,
    });
    setNumber('');
    setLabel('');
  };

  const placeholder =
    matchMode === 'exact'
      ? '+91 / full phone number'
      : matchMode === 'starts_with'
        ? 'Prefix e.g. 140 or +911800'
        : matchMode === 'name_contains'
          ? 'Text e.g. loan, bank, KYC'
          : 'Digits e.g. 1800 or 55501';

  return (
    <Screen
      title="Blocklist"
      subtitle="Block by number, prefix, digit sequence, or caller name text (e.g. loan)."
      scroll={false}
    >
      <View style={styles.form}>
        <Text style={styles.section}>Match rule</Text>
        <View style={styles.chips}>
          {MATCH_MODES.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => {
                setMatchMode(m.id);
                if (m.id !== 'exact' && applyTo === 'all') setApplyTo('call');
              }}
              style={[styles.chip, matchMode === m.id && styles.chipOn]}
            >
              <Text style={[styles.chipText, matchMode === m.id && styles.chipTextOn]}>
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.hint}>{MATCH_MODES.find((m) => m.id === matchMode)?.hint}</Text>

        {matchMode !== 'exact' ? (
          <>
            <Text style={styles.section}>Apply to</Text>
            <View style={styles.chips}>
              {APPLY_TO.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => setApplyTo(a.id)}
                  style={[styles.chip, applyTo === a.id && styles.chipOn]}
                >
                  <Text style={[styles.chipText, applyTo === a.id && styles.chipTextOn]}>
                    {a.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        <TextInput
          value={number}
          onChangeText={setNumber}
          placeholder={placeholder}
          placeholderTextColor={colors.mist}
          keyboardType={matchMode === 'name_contains' ? 'default' : 'phone-pad'}
          autoCapitalize={matchMode === 'name_contains' ? 'none' : 'sentences'}
          style={styles.input}
        />
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder="Label (optional)"
          placeholderTextColor={colors.mist}
          style={styles.input}
        />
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
        <PrimaryButton
          label={
            matchMode === 'exact'
              ? 'Add exact number'
              : matchMode === 'starts_with'
                ? 'Block numbers that start with…'
                : matchMode === 'name_contains'
                  ? 'Block names that contain…'
                  : 'Block numbers that contain…'
          }
          onPress={() => void onAdd()}
        />
      </View>

      <FlatList
        data={blocklist}
        keyExtractor={(item) => item.id}
        style={{ flex: 1, marginTop: spacing.md }}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemNumber}>
                {matchLabel(item.matchMode)} {item.number}
              </Text>
              <Text style={styles.itemMeta}>
                {item.label} · {categoryLabels[item.category]} · {applyLabel(item.applyTo)} ·{' '}
                {item.source}
              </Text>
            </View>
            <Pressable onPress={() => void removeFromBlocklist(item.id)}>
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Your blocklist is empty.</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    backgroundColor: colors.inkElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.md,
    gap: spacing.sm,
  },
  section: {
    fontFamily: fonts.bodyMed,
    fontSize: 12,
    color: colors.mist,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.mist,
    marginBottom: 4,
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.sm,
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
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: spacing.md,
  },
  itemNumber: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: colors.foam,
  },
  itemMeta: {
    marginTop: 3,
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.mist,
  },
  remove: {
    fontFamily: fonts.bodyMed,
    fontSize: 13,
    color: colors.alert,
  },
  empty: {
    marginTop: spacing.lg,
    fontFamily: fonts.body,
    color: colors.mist,
  },
});
