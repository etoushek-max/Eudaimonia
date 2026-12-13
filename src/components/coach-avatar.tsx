// The coach's face: Theo, the philosopher from setup. He breathes gently while idle, tilts his head and
// looks up while thinking, and leans in (eyes down toward the text box) while they type.
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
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

export type CoachMood = 'idle' | 'thinking' | 'listening';

export function CoachAvatar({ size = 40, mood = 'idle' }: { size?: number; mood?: CoachMood }) {
  const reduce = useReducedMotion();
  const breath = useSharedValue(1);
  const tilt = useSharedValue(0);
  const look = useSharedValue(0);
  const blink = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    const thinking = mood === 'thinking';
    breath.value = withRepeat(
      withTiming(thinking ? 1.05 : 1.03, { duration: thinking ? 800 : 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    // Thinking: a slow, ponderous tilt from side to side. Otherwise, still.
    tilt.value = thinking
      ? withRepeat(withSequence(withTiming(-6, { duration: 900 }), withTiming(6, { duration: 900 })), -1, true)
      : withTiming(0, { duration: 300 });
    // Thinking: eyes drift up. Listening: eyes down toward the text box.
    look.value = withTiming(thinking ? -1 : mood === 'listening' ? 0.7 : 0, { duration: 400 });
    blink.value = withRepeat(
      withSequence(withDelay(3200, withTiming(0.1, { duration: 90 })), withTiming(1, { duration: 110 })),
      -1,
      false,
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(tilt);
      cancelAnimation(blink);
    };
  }, [mood, reduce, breath, tilt, look, blink]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breath.value }, { rotate: `${tilt.value}deg` }],
  }));
  const eyesStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: look.value * size * 0.025 }, { scaleY: blink.value }],
  }));

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={mood === 'thinking' ? 'Theo, your coach, is thinking' : 'Theo, your coach'}
      style={[{ width: size, height: size }, bodyStyle]}>
      <TheoFigure size={size} />
      <Animated.View style={[StyleSheet.absoluteFill, eyesStyle]} pointerEvents="none">
        <TheoEyes size={size} />
      </Animated.View>
    </Animated.View>
  );
}
