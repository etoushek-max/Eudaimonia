// A small bar chart for Progress over time: one bar per week or month, with the value on top.
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function PeriodBars({
  labels,
  values,
  max,
  format,
  colour,
  height = 72,
}: {
  labels: string[];
  values: (number | null)[];
  max: number;
  format: (v: number) => string;
  colour?: string;
  height?: number;
}) {
  const theme = useTheme();
  const fill = colour ?? theme.accent;
  return (
    <View style={styles.row} accessibilityRole="image" accessibilityLabel={labels.map((l, i) => `${l}: ${values[i] === null ? 'none' : format(values[i]!)}`).join(', ')}>
      {values.map((v, i) => (
        <View key={`${labels[i]}-${i}`} style={styles.col}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.value}>
            {v === null ? '–' : format(v)}
          </ThemedText>
          <View style={[styles.track, { height, backgroundColor: theme.backgroundSelected }]}>
            {v !== null && (
              <View
                style={[
                  styles.bar,
                  { height: Math.max(3, (Math.min(v, max) / max) * height), backgroundColor: fill, opacity: i === values.length - 1 ? 0.6 : 1 },
                ]}
              />
            )}
          </View>
          <ThemedText type="small" themeColor="textSecondary" style={styles.label} numberOfLines={1}>
            {labels[i]}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.one, alignItems: 'flex-end' },
  col: { flex: 1, alignItems: 'center', gap: 2 },
  value: { fontSize: 11, lineHeight: 14 },
  track: { width: '70%', borderRadius: 4, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', borderRadius: 4 },
  label: { fontSize: 10, lineHeight: 13 },
});
