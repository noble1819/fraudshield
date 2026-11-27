import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts, spacing } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (next: boolean) => void;
};

export function ToggleRow({ title, subtitle, value, onChange }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.line, true: colors.signalDim }}
        thumbColor={value ? colors.signal : colors.mist}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: spacing.md,
  },
  copy: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.bodyMed,
    fontSize: 16,
    color: colors.foam,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.mist,
    lineHeight: 18,
  },
});
