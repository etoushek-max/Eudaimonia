import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { FinishSetup } from '@/components/finish-setup';
import { PhilosopherGuide } from '@/components/philosopher-guide';
import { ThemedText } from '@/components/themed-text';
import { Card, Row, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mapAreas } from '@/lib/life-map';
import { thenVsNow } from '@/lib/progress';
import { PULSE_QUESTIONS } from '@/lib/pulse';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

export default function ProgressScreen() {
  const { data, loaded } = useStore();
  if (!loaded) return <Screen>{null}</Screen>;
  // During setup (opened from "Main menu"): nothing to use yet, just a nudge back to the coach.
  if (!isSetupComplete(data)) return <FinishSetup title="Progress" />;
  const latest = data.lifeMaps.at(-1);
  // Change is measured against the first map on the same scale.
  const maps = data.lifeMaps.filter((m) => (m.scale ?? 'satisfaction') === (latest?.scale ?? 'satisfaction'));
  const first = maps.length > 1 ? maps[0] : null;
  const grew = first && latest ? thenVsNow(first.scores, latest.scores).filter((c) => c.change > 0).length : 0;
  const pulseChange = data.pulses.length > 1 ? thenVsNow(data.pulses[0].scores, data.pulses.at(-1)!.scores) : [];
  const pulseLabel = (k: string) => PULSE_QUESTIONS.find((q) => q.key === k)?.label ?? k;

  return (
    <Screen>
      <ThemedText type="subtitle">Progress</ThemedText>
      <PhilosopherGuide message={theoSays(grew, !!latest)} />

      {latest && (
        <View style={styles.section}>
          <ThemedText type="smallBold">Your life map</ThemedText>
          <Card>
            {mapAreas(latest).map((area) => (
              <AreaRow
                key={area}
                area={area}
                score={latest.scores[area]}
                change={first && typeof first.scores[area] === 'number' ? latest.scores[area] - first.scores[area] : 0}
                focus={latest.focus.includes(area)}
              />
            ))}
          </Card>
        </View>
      )}

      <View style={styles.section}>
        <ThemedText type="smallBold">How life feels</ThemedText>
        <Card>
          {pulseChange.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Every two weeks Theo asks how life feels. Once there are two, you will see here how far you have come.
            </ThemedText>
          ) : (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                {new Date(data.pulses[0].takenAt).toLocaleDateString()} to now
              </ThemedText>
              {pulseChange.map((c) => (
                <Row key={c.key} style={styles.between}>
                  <ThemedText style={styles.flex}>{pulseLabel(c.key)}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {c.then} → {c.now}
                  </ThemedText>
                  <Change change={c.change} />
                </Row>
              ))}
            </>
          )}
        </Card>
      </View>
    </Screen>
  );
}

/** One encouraging line from Theo, from what's actually there. */
function theoSays(grew: number, hasMap: boolean): string {
  if (grew > 0)
    return `Look at that: ${grew} ${grew === 1 ? 'part of your life has' : 'parts of your life have'} grown since you started. Tap one to see how.`;
  if (hasMap) return 'Tap any part of your life to see how it is going, and ask me how to grow it.';
  return 'Your progress shows here once you have made your life map with me.';
}

function AreaRow({ area, score, change, focus }: { area: string; score: number; change: number; focus: boolean }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${area}, ${score} out of 10. See progress`}
      onPress={() => router.push({ pathname: '/area', params: { name: area } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <View style={styles.flex}>
        <ThemedText>{area}</ThemedText>
        {focus && (
          <ThemedText type="small" style={{ color: theme.accent }}>
            Focus area
          </ThemedText>
        )}
      </View>
      <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <View style={[styles.fill, { width: `${score * 10}%`, backgroundColor: theme.accent }]} />
      </View>
      <ThemedText type="small" themeColor="textSecondary" style={styles.score}>
        {score}/10
      </ThemedText>
      <Change change={change} />
      <ThemedText themeColor="textSecondary">›</ThemedText>
    </Pressable>
  );
}

function Change({ change }: { change: number }) {
  const theme = useTheme();
  return (
    <ThemedText type="smallBold" style={[styles.delta, { color: change > 0 ? theme.accent : theme.textSecondary }]}>
      {change > 0 ? `▲ ${change}` : change < 0 ? `▼ ${-change}` : ''}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  between: { justifyContent: 'space-between', flexWrap: 'nowrap' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  track: { width: 64, height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  score: { minWidth: 36, textAlign: 'right' },
  delta: { minWidth: 32, textAlign: 'right' },
});
