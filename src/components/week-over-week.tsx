// Progress, top: this week next to last week. Doing what you said (overall and per habit) and where
// the parts of your focus areas stand. One colour; arrows show the direction.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Row } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { weekOverWeek } from '@/lib/discipline';
import { HOME } from '@/lib/routes';
import { useStore } from '@/state/store';

const pct = (r: number | null) => (r === null ? '–' : `${Math.round(r * 100)}%`);

export function WeekOverWeek() {
  const { data } = useStore();
  const theme = useTheme();
  const w = weekOverWeek(data);
  const diff = w.thisWeek.rate !== null && w.lastWeek.rate !== null ? Math.round((w.thisWeek.rate - w.lastWeek.rate) * 100) : null;
  const changed = w.parts.filter((p) => p.last !== null && p.last !== p.now);
  const shownParts = (changed.length ? changed : w.parts).slice(0, 6);

  return (
    <Card>
      <ThemedText type="smallBold">Week over week</ThemedText>

      <Row style={styles.headline}>
        <View style={styles.stat}>
          <ThemedText type="small" themeColor="textSecondary">
            Last week
          </ThemedText>
          <ThemedText type="subtitle">{pct(w.lastWeek.rate)}</ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText type="small" themeColor="textSecondary">
            This week so far
          </ThemedText>
          <ThemedText type="subtitle" style={{ color: theme.accent }}>
            {pct(w.thisWeek.rate)}
          </ThemedText>
        </View>
        {diff !== null && diff !== 0 && (
          <ThemedText type="smallBold" themeColor="textSecondary">
            {diff > 0 ? `▲ ${diff}` : `▼ ${-diff}`}
          </ThemedText>
        )}
      </Row>
      <ThemedText type="small" themeColor="textSecondary">
        Doing what you said you would: habits on their days, plus tasks you planned.
      </ThemedText>

      {w.habits.map((h) => (
        <Row key={h.name} style={styles.between}>
          <ThemedText type="small" style={styles.flex}>
            {h.name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {h.last ? `${h.last.done}/${h.last.planned}` : '–'} → {h.now.done}/{h.now.planned}
          </ThemedText>
        </Row>
      ))}

      {shownParts.length > 0 && (
        <View style={styles.parts}>
          <ThemedText type="small">Your focus areas, part by part</ThemedText>
          {shownParts.map((p) => {
            const d = p.last === null ? 0 : p.now - p.last;
            return (
              <Row key={`${p.area}-${p.part}`} style={styles.between}>
                <ThemedText type="small" style={styles.flex}>
                  {p.part}
                  <ThemedText type="small" themeColor="textSecondary">
                    {' '}· {p.area}
                  </ThemedText>
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {p.last === null || p.last === p.now ? `${p.now}/10` : `${p.last} → ${p.now}`}
                  {d > 0 ? `  ▲ ${d}` : d < 0 ? `  ▼ ${-d}` : ''}
                </ThemedText>
              </Row>
            );
          })}
          <ThemedText type="small" themeColor="textSecondary">
            Theo asks where these are at each weekly check-in.
          </ThemedText>
        </View>
      )}

      {w.habits.length === 0 && w.thisWeek.planned === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          Nothing planned yet this week. Plan it with Theo and you’ll see it here.
        </ThemedText>
      )}
      <Button
        label="Do my weekly check-in"
        kind="secondary"
        small
        onPress={() => router.navigate({ pathname: HOME as '/', params: { start: 'review' } })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  headline: { alignItems: 'flex-end', gap: Spacing.four, flexWrap: 'nowrap' },
  stat: { gap: 0 },
  between: { justifyContent: 'space-between', flexWrap: 'nowrap', gap: Spacing.two },
  flex: { flex: 1 },
  parts: { gap: Spacing.one, paddingTop: Spacing.two },
});
