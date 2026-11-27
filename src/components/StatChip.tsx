import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radii, spacing } from '../theme';

type Props = {
  label: string;
  value: string | number;
  accent?: string;
};

export function StatChip({ label, value, accent = colors.signal }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={[styles.value, { color: accent }]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.inkElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 78,
    justifyContent: 'center',
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 26,
    letterSpacing: -0.5,
  },
  label: {
    marginTop: 4,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.mist,
  },
});
