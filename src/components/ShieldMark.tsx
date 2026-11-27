import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../theme';

type Props = {
  active: boolean;
  size?: number;
};

export function ShieldMark({ active, size = 120 }: Props) {
  const pulse = useSharedValue(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    // Pulse in both states — green when live, red alert pulse when stopped.
    pulse.value = withRepeat(
      withTiming(1, { duration: active ? 2200 : 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    if (active) {
      spin.value = withRepeat(withTiming(1, { duration: 12000, easing: Easing.linear }), -1, false);
    } else {
      spin.value = withTiming(0, { duration: 400 });
    }
  }, [active, pulse, spin]);

  const accent = active ? colors.signal : colors.alert;
  const fill = active ? 'rgba(46,230,166,0.14)' : 'rgba(255,107,74,0.16)';
  const pulseScale = active ? 0.08 : 0.12;

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * pulseScale }],
    opacity: 0.25 + pulse.value * 0.45,
  }));

  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Animated.View
        style={[
          styles.ring,
          ringStyle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: accent,
          },
        ]}
      />
      <Animated.View style={[styles.sweepWrap, { width: size, height: size }, sweepStyle]}>
        <View style={styles.sweepPivot}>
          <View
            style={[
              styles.sweep,
              {
                width: size * 0.42,
                height: 2,
                backgroundColor: active ? colors.signal : colors.alert,
              },
            ]}
          />
        </View>
      </Animated.View>
      <View
        style={[
          styles.core,
          {
            width: size * 0.58,
            height: size * 0.58,
            borderRadius: size * 0.2,
            backgroundColor: fill,
            borderColor: accent,
          },
        ]}
      >
        <View
          style={[
            styles.badge,
            {
              borderColor: accent,
              backgroundColor: active ? colors.signal : colors.alert,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  sweepWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sweepPivot: {
    width: '100%',
    height: 2,
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingLeft: '50%',
  },
  sweep: {},
  core: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  badge: {
    width: 28,
    height: 34,
    borderWidth: 2,
    borderRadius: 6,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
  },
});
