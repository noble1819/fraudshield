import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { categoryColors, categoryLabels, colors, fonts, radii, spacing } from '../theme';
import { BlockedEntry } from '../types';

function formatTime(ts: number) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ActivityRow({ item }: { item: BlockedEntry }) {
  const accent = categoryColors[item.category] ?? colors.mist;
  return (
    <View style={styles.row}>
      <View style={[styles.rail, { backgroundColor: accent }]} />
      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={styles.number}>{item.callerName || item.number}</Text>
          <Text style={styles.score}>{item.riskScore}</Text>
        </View>
        <Text style={styles.meta}>
          {item.callerName ? `${item.number} · ` : ''}
          {item.channel === 'call' ? 'Call' : 'Message'} · {categoryLabels[item.category]} ·{' '}
          {formatTime(item.timestamp)}
        </Text>
        {item.preview ? (
          <Text style={styles.preview} numberOfLines={2}>
            {item.preview}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    backgroundColor: colors.inkElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  rail: {
    width: 4,
  },
  body: {
    flex: 1,
    padding: spacing.md,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  number: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    color: colors.foam,
  },
  score: {
    fontFamily: fonts.displayMed,
    fontSize: 14,
    color: colors.signal,
  },
  meta: {
    marginTop: 4,
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.mist,
  },
  preview: {
    marginTop: 8,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.foam,
    opacity: 0.85,
    lineHeight: 18,
  },
});
