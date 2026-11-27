import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { ActivityRow } from '../components/ActivityRow';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { useShield } from '../context/ShieldContext';
import { colors, fonts, spacing } from '../theme';

export function ActivityScreen() {
  const { activity, clearActivity } = useShield();

  return (
    <Screen
      title="Activity"
      subtitle="Every fraud call and message FraudShield stopped."
      scroll={false}
      style={{ paddingBottom: 0 }}
    >
      {activity.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No blocks yet</Text>
          <Text style={styles.emptyCopy}>
            Simulate a threat from Home, or wait for real interceptions once device call/SMS
            screening is enabled.
          </Text>
        </View>
      ) : (
        <FlatList
          data={activity}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ActivityRow item={item} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            <PrimaryButton
              label="Clear history"
              variant="ghost"
              onPress={() => void clearActivity()}
              style={{ marginTop: spacing.md }}
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: spacing.xxl,
  },
  empty: {
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.foam,
  },
  emptyCopy: {
    marginTop: spacing.sm,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.mist,
    lineHeight: 22,
  },
});
