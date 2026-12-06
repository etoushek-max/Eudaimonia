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
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { GUIDE_NAME } from '@/lib/guide';

const SKIN = '#E9B994';
const HAIR = '#ECE7DF';
const HAIR_SHADE = '#D6CEC2';
const TOGA = '#FBF4E6';
const LAUREL = '#6E9F7F';
const INK = '#3B2A25';

/** Leaves of the wreath, as [cx, cy, rotation]. */
const LEAVES: [number, number, number][] = [
  [30, 30, -50], [35, 24, -35], [41, 20, -20], [47, 18, -5],
  [53, 18, 5], [59, 20, 20], [65, 24, 35], [70, 30, 50],
];

function Philosopher({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={49} fill="#FFE9DC" />
      {/* Toga, with a terracotta drape over one shoulder */}
      <Path d="M14 100 C16 78 30 70 50 70 C70 70 84 78 86 100 Z" fill={TOGA} />
      <Path d="M30 74 C42 80 54 90 60 100 L70 100 C64 88 54 78 42 71 Z" fill="#C4522F" opacity={0.85} />
      {/* Neck */}
      <Path d="M43 60 L57 60 L56 72 L44 72 Z" fill={SKIN} />
      {/* Hair behind the head */}
      <Circle cx={31} cy={42} r={8} fill={HAIR} />
      <Circle cx={69} cy={42} r={8} fill={HAIR} />
      <Circle cx={33} cy={52} r={6} fill={HAIR_SHADE} />
      <Circle cx={67} cy={52} r={6} fill={HAIR_SHADE} />
      {/* Face */}
      <Ellipse cx={50} cy={44} rx={17} ry={19} fill={SKIN} />
      {/* Ears */}
      <Ellipse cx={33} cy={46} rx={3} ry={4.5} fill={SKIN} />
      <Ellipse cx={67} cy={46} rx={3} ry={4.5} fill={SKIN} />
      {/* Curly hair across the top */}
      <G fill={HAIR}>
        <Circle cx={38} cy={29} r={6} />
        <Circle cx={45} cy={26} r={6} />
        <Circle cx={52} cy={25} r={6} />
        <Circle cx={59} cy={27} r={6} />
        <Circle cx={64} cy={31} r={5} />
      </G>
      {/* Laurel wreath */}
      <G fill={LAUREL}>
        {LEAVES.map(([cx, cy, r]) => (
          <Ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={4.2} ry={2} transform={`rotate(${r} ${cx} ${cy})`} />
        ))}
      </G>
      {/* Bushy brows */}
      <Path d="M38 39 Q42 35.5 46.5 38.5" stroke={HAIR_SHADE} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M53.5 38.5 Q58 35.5 62 39" stroke={HAIR_SHADE} strokeWidth={3} strokeLinecap="round" fill="none" />
      {/* Cheeks */}
      <Circle cx={38} cy={51} r={3.5} fill="#F2A08A" opacity={0.45} />
      <Circle cx={62} cy={51} r={3.5} fill="#F2A08A" opacity={0.45} />
      {/* Nose */}
      <Path d="M50 44 Q48 50 50.5 51.5" stroke="#C98E6C" strokeWidth={1.6} strokeLinecap="round" fill="none" />
      {/* Beard and moustache */}
      <Path
        d="M34 50 C34 66 42 76 50 76 C58 76 66 66 66 50 C62 56 57 57 50 57 C43 57 38 56 34 50 Z"
        fill={HAIR}
      />
      <G fill={HAIR_SHADE}>
        <Circle cx={42} cy={66} r={2.2} />
        <Circle cx={50} cy={70} r={2.2} />
        <Circle cx={58} cy={66} r={2.2} />
        <Circle cx={46} cy={62} r={1.8} />
        <Circle cx={54} cy={62} r={1.8} />
      </G>
      <Path d="M41 55 Q45.5 52 50 54.5 Q54.5 52 59 55 Q54 57.5 50 56.5 Q46 57.5 41 55 Z" fill={HAIR_SHADE} />
      {/* Smile */}
      <Path d="M46 59 Q50 62 54 59" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** His eyes, on their own layer so they can blink. */
function Eyes({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Ellipse cx={42.5} cy={44} rx={2.2} ry={2.6} fill={INK} />
      <Ellipse cx={57.5} cy={44} rx={2.2} ry={2.6} fill={INK} />
    </Svg>
  );
}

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
    transform: [
      { translateY: sway.value * -2 },
      { rotate: `${(sway.value - 0.5) * 3 + nod.value * 6}deg` },
    ],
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
          <Philosopher size={size} />
          <Animated.View style={[StyleSheet.absoluteFill, eyesStyle]} pointerEvents="none">
            <Eyes size={size} />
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
