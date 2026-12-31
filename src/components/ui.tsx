import { HeaderHeightContext } from 'expo-router/react-navigation';
import { type ComponentRef, createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ViewProps,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabInset, MaxContentWidth, Shadows, Spacing } from '@/constants/theme';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useTheme } from '@/hooks/use-theme';

import { showDialog } from './dialog';
import { ThemedText } from './themed-text';

type ViewRef = ComponentRef<typeof View>;
const ScrollToContext = createContext<(target: ViewRef | null) => void>(() => {});
/** Scrolls the surrounding Screen so a view sits at the top. */
export const useScrollTo = () => useContext(ScrollToContext);

export function Screen({
  children,
  scroll = true,
  underHeader = false,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  /** True for screens shown below a navigation header (e.g. Settings): no room needed for the web tab bar. */
  underHeader?: boolean;
}) {
  const theme = useTheme();
  // Below a navigation header the screen's frame starts under it, so the keyboard maths needs its height.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  // Fixed screens (Theo's chat): on iPhone the tab bar floats over the bottom of the screen, on Android
  // it usually sits below it. Measure where this screen ends: if it reaches the bottom of the window,
  // the tab bar covers it, so lift the text bar above it. The bottom safe-area inset there already
  // includes the tab bar's height. While typing, the bar is behind the keyboard.
  const insets = useSafeAreaInsets();
  const typing = useKeyboardVisible();
  const frame = useRef<ViewRef>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ViewRef>(null);
  const scrollTo = useCallback((target: ViewRef | null) => {
    if (!target || !content.current) return;
    target.measureLayout(content.current, (_x, y) =>
      scroller.current?.scrollTo({ y: Math.max(0, y - Spacing.two), animated: true }),
    );
  }, []);
  const [underTabBar, setUnderTabBar] = useState(false);
  const fixedTab = !scroll && !underHeader && Platform.OS !== 'web';
  const measure = () =>
    frame.current?.measureInWindow((_x, y, _w, h) =>
      setUnderTabBar(Dimensions.get('window').height - (y + h) < 2),
    );
  const tabBarRoom = !fixedTab
    ? 0
    : underTabBar && !typing
      ? insets.bottom + Spacing.two
      : Spacing.two;
  const inner = (
    <View
      ref={content}
      collapsable={false}
      style={[
        styles.inner,
        underHeader && styles.innerUnderHeader,
        tabBarRoom > 0 && { paddingBottom: tabBarRoom },
      ]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView
      ref={frame}
      onLayout={fixedTab ? measure : undefined}
      style={[styles.screen, { backgroundColor: theme.background }]}
      edges={underHeader ? ['left', 'right'] : ['top', 'left', 'right']}>
      <WarmGlow />
      {/* Expo apps are edge-to-edge on Android, so the window doesn't resize for the keyboard:
          `padding` on both platforms keeps text boxes and Send buttons above it. */}
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        keyboardVerticalOffset={underHeader ? headerHeight : 0}>
        {scroll ? (
          <ScrollView
            ref={scroller}
            contentContainerStyle={styles.scroll}
            // A tap on a button while typing presses it, instead of only closing the keyboard.
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            <ScrollToContext value={scrollTo}>{inner}</ScrollToContext>
          </ScrollView>
        ) : (
          inner
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** A soft peach wash behind the top of every screen. Decorative only. */
function WarmGlow() {
  const theme = useTheme();
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={[styles.glow, styles.glowPeach, { backgroundColor: theme.accentSoft }]} />
    </View>
  );
}

export function Card({ style, ...props }: ViewProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, style]}
      {...props}
    />
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  small,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  small?: boolean;
}) {
  const theme = useTheme();
  const bg = kind === 'primary' ? theme.accent : kind === 'danger' ? theme.danger : theme.backgroundSelected;
  const fg = kind === 'secondary' ? theme.text : theme.onAccent;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        kind !== 'secondary' && !disabled && { boxShadow: Shadows.button },
        { backgroundColor: bg, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
      ]}>
      <ThemedText type="smallBold" style={{ color: fg }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Pill({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const theme = useTheme();
  // Hover (web / pointer devices): deepen the colour and outline it, so it's clear what you're about to pick.
  const [hovered, setHovered] = useState(false);
  const bg = selected
    ? hovered
      ? theme.accentHover
      : theme.accent
    : hovered
      ? theme.selectedHover
      : theme.backgroundSelected;
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: bg,
          borderColor: hovered && !selected ? theme.accent : 'transparent',
          transform: [{ scale: pressed ? 0.96 : hovered ? 1.04 : 1 }],
        },
      ]}>
      <ThemedText type="small" style={{ color: selected ? theme.onAccent : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Row({ style, ...props }: ViewProps) {
  return <View style={[styles.row, style]} {...props} />;
}

/** Yes/no confirmation that works on phones and on the web. */
export function confirm(title: string, message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    showDialog({ title, message, onYes });
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'OK', style: 'destructive', onPress: onYes },
  ]);
}

export function notify(title: string, message: string) {
  if (Platform.OS === 'web') showDialog({ title, message });
  else Alert.alert(title, message);
}


const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingBottom: BottomTabInset + Spacing.six },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Platform.OS === 'web' ? Spacing.six + Spacing.four : Spacing.three,
    gap: Spacing.three,
  },
  innerUnderHeader: { paddingTop: Spacing.three },
  glow: { position: 'absolute', borderRadius: 999 },
  glowPeach: { width: 380, height: 380, top: -200, left: -160, opacity: 0.8 },
  card: {
    borderRadius: Spacing.four,
    padding: Spacing.three + Spacing.one,
    gap: Spacing.two,
    borderWidth: 1,
    boxShadow: Shadows.card,
  },
  button: {
    paddingVertical: Spacing.three - Spacing.one,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.five,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSmall: { paddingVertical: Spacing.one + Spacing.half, paddingHorizontal: Spacing.two + Spacing.one },
  pill: {
    paddingVertical: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.five,
    borderWidth: 1.5,
    cursor: 'pointer',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
});
