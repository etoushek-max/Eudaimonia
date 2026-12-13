// The philosopher guide who walks people through their life map: a friendly old Greek with a
// laurel wreath, beside a speech bubble. He sways gently, blinks, and nods each time he speaks.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { TheoEyes, TheoFigure } from '@/components/theo';
import { ThemedText } from '@/components/themed-text';
import { Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { GUIDE_NAME } from '@/lib/guide';

export function PhilosopherGuide({ message, size = 72 }: { message: string; size?: number }) {
  const theme = useTheme();
  const reduce = useReducedMotion();
  const sway = useSharedValue(0);
  const nod = useSharedValue(0);
  const blink = useSharedValue(1);
  const textIn = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    sway.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
    blink.value = withRepeat(
      withSequence(withDelay(2800, withTiming(0.1, { duration: 90 })), withTiming(1, { duration: 110 })),
      -1,
      false,
    );
    return () => {
      cancelAnimation(sway);
      cancelAnimation(blink);
    };
  }, [reduce, sway, blink]);

  // Each new line: a small nod, and the words rise into the bubble.
  useEffect(() => {
    if (reduce) return;
    nod.value = withSequence(withTiming(1, { duration: 160 }), withTiming(0, { duration: 260 }));
    textIn.value = 0;
    textIn.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) });
  }, [message, reduce, nod, textIn]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sway.value * -2 }, { rotate: `${(sway.value - 0.5) * 3 + nod.value * 6}deg` }],
  }));
  const eyesStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: textIn.value,
    transform: [{ translateY: (1 - textIn.value) * 6 }],
  }));

  return (
    <View style={styles.row}>
      <View style={styles.figure}>
        <Animated.View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${GUIDE_NAME}, your guide, an old Greek philosopher`}
          style={[{ width: size, height: size }, bodyStyle]}>
          <TheoFigure size={size} />
          <Animated.View style={[StyleSheet.absoluteFill, eyesStyle]} pointerEvents="none">
            <TheoEyes size={size} />
          </Animated.View>
        </Animated.View>
        <ThemedText type="small" themeColor="textSecondary" style={styles.name}>
          {GUIDE_NAME}
        </ThemedText>
      </View>
      <View
        style={[styles.bubble, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
        accessibilityLiveRegion="polite">
        <View style={[styles.tail, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]} />
        <Animated.View style={textStyle}>
          <ThemedText>{message}</ThemedText>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  figure: { alignItems: 'center', gap: 2 },
  name: { fontWeight: '700' },
  bubble: {
    flex: 1,
    // Tall enough for most of his lines, so the controls below don't jump as he talks.
    minHeight: 112,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Spacing.four,
    borderTopLeftRadius: Spacing.one,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    boxShadow: Shadows.card,
  },
  tail: {
    position: 'absolute',
    left: -7,
    top: 16,
    width: 14,
    height: 14,
    borderLeftWidth: 1,
    borderBottomWidth: 1,
    transform: [{ rotate: '45deg' }],
  },
});
