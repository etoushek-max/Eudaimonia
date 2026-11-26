// Today's one-off objectives from the week plan (the coach's or added by hand), tickable.
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui';
import { AreaColors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dateKey } from '@/lib/dates';
import { useStore } from '@/state/store';

export function TodayObjectives() {
  const { data, togglePlanItem } = useStore();
  const theme = useTheme();
  const today = dateKey();
  const items = data.plan
    .filter((p) => p.date === today)
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  return (
    <Card>
      <ThemedText type="smallBold">Today’s objectives</ThemedText>
      {items.length === 0 ? (
        <Pressable accessibilityRole="link" onPress={() => router.navigate('/week')}>
          <ThemedText type="small" themeColor="textSecondary">
            Nothing planned for today yet.{' '}
            <ThemedText type="small" themeColor="accent">
              Plan your week →
            </ThemedText>
          </ThemedText>
        </Pressable>
      ) : (
        items.map((item) => {
          const colour = AreaColors[item.area];
          return (
            <Pressable
              key={item.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.done }}
              accessibilityLabel={item.title}
              onPress={() => togglePlanItem(item.id)}
              style={styles.row}>
              <View style={[styles.check, { borderColor: colour, backgroundColor: item.done ? colour : 'transparent' }]}>
                {item.done ? <ThemedText style={[styles.tick, { color: theme.onAccent }]}>✓</ThemedText> : null}
              </View>
              <View style={styles.flex}>
                <ThemedText style={item.done && styles.done}>{item.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {item.area}
                  {item.time ? ` · ${item.time}` : ''}
                </ThemedText>
              </View>
            </Pressable>
          );
        })
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 14, lineHeight: 18 },
  flex: { flex: 1 },
  done: { textDecorationLine: 'line-through', opacity: 0.6 },
});
