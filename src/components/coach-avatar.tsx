// The coach's face: a warm little sun. It breathes gently while idle, and looks up with spinning rays while thinking.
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
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export type CoachMood = 'idle' | 'thinking' | 'listening';

const RAYS = 12;

export function CoachAvatar({ size = 40, mood = 'idle' }: { size?: number; mood?: CoachMood }) {
  const reduce = useReducedMotion();
  const breath = useSharedValue(1);
  const spin = useSharedValue(0);
  const look = useSharedValue(0);
  const blink = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    const thinking = mood === 'thinking';
    breath.value = withRepeat(
      withTiming(thinking ? 1.06 : 1.035, { duration: thinking ? 700 : 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    spin.value = 0;
    spin.value = withRepeat(withTiming(360, { duration: thinking ? 4000 : 30000, easing: Easing.linear }), -1, false);
    // Thinking: eyes drift up. Listening: a little lean in (eyes down toward the text box).
    look.value = withTiming(thinking ? -1 : mood === 'listening' ? 0.6 : 0, { duration: 400 });
    blink.value = withRepeat(
      withSequence(
        withDelay(3200, withTiming(0.1, { duration: 90 })),
        withTiming(1, { duration: 110 }),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(spin);
      cancelAnimation(blink);
    };
  }, [mood, reduce, breath, spin, look, blink]);

  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ scale: breath.value }] }));
  const raysStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const eyesStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: look.value * size * 0.05 }, { scaleY: blink.value }],
  }));

  const face = size * 0.68;
  const eye = Math.max(2, size * 0.075);
  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={mood === 'thinking' ? 'Your coach is thinking' : 'Your coach'}
      style={[{ width: size, height: size }, bodyStyle]}>
      {/* Rays */}
      <Animated.View style={[StyleSheet.absoluteFill, raysStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {Array.from({ length: RAYS }, (_, i) => (
            <Rect
              key={i}
              x={47}
              y={2}
              width={6}
              height={14}
              rx={3}
              fill={i % 2 ? '#F6B93B' : '#F2A65A'}
              opacity={0.85}
              transform={`rotate(${(360 / RAYS) * i} 50 50)`}
            />
          ))}
        </Svg>
      </Animated.View>
      {/* Face */}
      <View style={[styles.center, StyleSheet.absoluteFill]}>
        <Svg width={face} height={face} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="glow" cx="40%" cy="35%" r="70%">
              <Stop offset="0" stopColor="#FFD58A" />
              <Stop offset="0.6" stopColor="#F6B04B" />
              <Stop offset="1" stopColor="#EE9A4D" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={49} fill="url(#glow)" />
          <Ellipse cx={26} cy={60} rx={9} ry={6} fill="#F08A6B" opacity={0.45} />
          <Ellipse cx={74} cy={60} rx={9} ry={6} fill="#F08A6B" opacity={0.45} />
          <Path d="M36 64 Q50 76 64 64" stroke="#7A3B26" strokeWidth={4.5} strokeLinecap="round" fill="none" />
        </Svg>
      </View>
      {/* Eyes, separate so they can blink and look around */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.eyes, { top: size * 0.4, gap: size * 0.14 }, eyesStyle]}>
        <View style={[styles.eye, { width: eye, height: eye * 1.3, borderRadius: eye }]} />
        <View style={[styles.eye, { width: eye, height: eye * 1.3, borderRadius: eye }]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  eyes: { flexDirection: 'row', justifyContent: 'center', bottom: undefined },
  eye: { backgroundColor: '#4A2A1E' },
});
