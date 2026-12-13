// The ⚙ gear that opens Settings. Shown on every tab (web: in the top bar; phones: top-right corner).
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

export function SettingsButton({ size = 44 }: { size?: number }) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);
  // No settings to change until setup is done.
  if (!isSetupComplete(useStore().data)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      hitSlop={8}
      onPress={() => router.push('/settings')}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.gear,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: hovered ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: hovered ? theme.accent : theme.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <ThemedText style={[styles.glyph, { fontSize: size * 0.5, lineHeight: size * 0.6, color: theme.textSecondary }]}>
        ⚙
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gear: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', boxShadow: Shadows.card, cursor: 'pointer' },
  glyph: { textAlign: 'center' },
});
