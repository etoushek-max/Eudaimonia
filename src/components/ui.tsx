import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, useState } from 'react';
import {
  Alert,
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
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

import { showDialog } from './dialog';
import { ThemedText } from './themed-text';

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
  // On phones the ⚙ gear floats in the top-right corner of every tab (once setup is done): leave room
  // for it, so nothing at the top of a screen sits underneath it.
  const { data } = useStore();
  const gearRoom = Platform.OS !== 'web' && !underHeader && isSetupComplete(data);
  // The phone tab bar floats over the bottom of each tab. Scrolling screens pad their content for it;
  // fixed screens (the coach chat) need room so the text bar and Send sit above it. While the
  // keyboard is open the tab bar is behind it, so the room goes.
  const insets = useSafeAreaInsets();
  const typing = useKeyboardVisible();
  const tabBarRoom =
    !scroll && !underHeader && Platform.OS !== 'web' ? (typing ? Spacing.two : insets.bottom + TabBarHeight) : 0;
  const inner = (
    <View
      style={[
        styles.inner,
        underHeader && styles.innerUnderHeader,
        gearRoom && styles.innerUnderGear,
        tabBarRoom > 0 && { paddingBottom: tabBarRoom },
      ]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView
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
            contentContainerStyle={styles.scroll}
            // A tap on a button while typing presses it, instead of only closing the keyboard.
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            {inner}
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

/** Height of the phone tab bar above the bottom safe area. */
const TabBarHeight = Platform.select({ ios: 56, android: 80 }) ?? 0;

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
  // The gear is 40 tall, 8 below the safe area: start content just under it.
  innerUnderGear: { paddingTop: 56 },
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
