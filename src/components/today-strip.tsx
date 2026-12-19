// Top of Theo's home: today's habits and planned actions in one tap-to-open strip, so the chat keeps the room.
// Tick things off here, or just tell Theo ("did my walk") and he ticks them off for you.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AreaColors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dateKey } from '@/lib/dates';
import type { Area } from '@/lib/types';
import { isScheduled } from '@/lib/week';
import { useStore } from '@/state/store';

type Item = { key: string; title: string; detail: string; area: Area; done: boolean; toggle: () => void };

export function TodayStrip() {
  const { data, setStatus, togglePlanItem } = useStore();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const today = dateKey();

  const items: Item[] = [
    ...data.habits
      .filter((h) => isScheduled(h, today))
      .map((h) => {
        const done = data.log[today]?.[h.id] === 'done';
        return {
          key: h.id,
          title: h.name,
          detail: ['Habit', h.time].filter(Boolean).join(' · '),
          area: h.area,
          done,
          toggle: () => setStatus(h.id, done ? null : 'done'),
        };
      }),
    ...data.plan
      .filter((p) => p.date === today)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
      .map((p) => ({
        key: p.id,
        title: p.title,
        detail: ['Planned', p.time].filter(Boolean).join(' · '),
        area: p.area,
        done: p.done,
        toggle: () => togglePlanItem(p.id),
      })),
  ];
  if (items.length === 0) return null;
  const doneCount = items.filter((i) => i.done).length;

  return (
    <View style={[styles.strip, { backgroundColor: theme.backgroundElement }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Today: ${doneCount} of ${items.length} done. ${open ? 'Hide' : 'Show'} list`}
        onPress={() => setOpen((o) => !o)}
        style={styles.header}>
        <ThemedText type="smallBold">Today</ThemedText>
        <View style={styles.dots}>
          {items.map((i) => (
            <View
              key={i.key}
              style={[styles.dot, { borderColor: AreaColors[i.area], backgroundColor: i.done ? AreaColors[i.area] : 'transparent' }]}
            />
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {doneCount} of {items.length} {open ? '▴' : '▾'}
        </ThemedText>
      </Pressable>
      {open &&
        items.map((i) => (
          <Pressable
            key={i.key}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: i.done }}
            accessibilityLabel={i.title}
            onPress={i.toggle}
            style={styles.row}>
            <View
              style={[styles.check, { borderColor: AreaColors[i.area], backgroundColor: i.done ? AreaColors[i.area] : 'transparent' }]}>
              {i.done ? <ThemedText style={[styles.tick, { color: theme.onAccent }]}>✓</ThemedText> : null}
            </View>
            <View style={styles.flex}>
              <ThemedText style={i.done && styles.doneText}>{i.title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {i.detail}
              </ThemedText>
            </View>
          </Pressable>
        ))}
      {open && (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/week')}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
          <ThemedText type="smallBold" style={{ color: theme.accent }}>
            Open calendar ›
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { borderRadius: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, gap: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 32 },
  dots: { flex: 1, flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 14, lineHeight: 18, fontWeight: '800' },
  flex: { flex: 1 },
  doneText: { textDecorationLine: 'line-through', opacity: 0.6 },
});
