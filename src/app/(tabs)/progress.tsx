import { StyleSheet, View } from 'react-native';

import { PhilosopherGuide } from '@/components/philosopher-guide';
import { ThemedText } from '@/components/themed-text';
import { Card, Row, Screen } from '@/components/ui';
import { AreaColors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseVisionPicture } from '@/lib/profile';
import { areaColour, FULL_COLOUR_AT, habitStats, showingUp, thenVsNow } from '@/lib/progress';
import { PULSE_QUESTIONS } from '@/lib/pulse';
import { AREAS, type Area } from '@/lib/types';
import { useStore } from '@/state/store';
import { FinishSetup } from '@/components/finish-setup';
import { isSetupComplete } from '@/lib/setup';

/** Blend from the grey "sketch" towards the area's colour as it's earned. */
function blend(from: string, to: string, t: number): string {
  const a = from.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  const b = to.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export default function ProgressScreen() {
  const { data, loaded } = useStore();
  const theme = useTheme();
  if (!loaded) return <Screen>{null}</Screen>;
  // During setup (opened from "Main menu"): nothing to use yet, just a nudge back to the coach.
  if (!isSetupComplete(data)) return <FinishSetup title="Progress" />;
  const colour = areaColour(data.habits, data.log);
  const scenes = data.profile ? parseVisionPicture(data.profile) : [];
  const activeAreas = AREAS.filter(
    (a) => data.habits.some((h) => h.area === a) || scenes.some((s) => s.area.toLowerCase() === a.toLowerCase()),
  );
  const days = showingUp(data.log);
  // Then vs now: the first life map and pulse against the latest (only when there are two to compare).
  const maps = data.lifeMaps.filter((m) => (m.scale ?? 'satisfaction') === (data.lifeMaps.at(-1)?.scale ?? 'satisfaction'));
  const mapChange = maps.length > 1 ? thenVsNow(maps[0].scores, maps.at(-1)!.scores) : [];
  const pulseChange =
    data.pulses.length > 1 ? thenVsNow(data.pulses[0].scores, data.pulses.at(-1)!.scores) : [];
  const pulseLabel = (k: string) => PULSE_QUESTIONS.find((q) => q.key === k)?.label ?? k;
  const grew = [...mapChange, ...pulseChange].filter((c) => c.change > 0).length;

  return (
    <Screen>
      <ThemedText type="subtitle">Progress</ThemedText>
      <PhilosopherGuide message={theoSays(days.streak, grew, maps.length > 1 || data.pulses.length > 1)} />

      <Row style={styles.stats}>
        <Stat value={days.streak} label={days.streak === 1 ? 'day in a row' : 'days in a row'} />
        <Stat value={days.best} label="best run" />
        <Stat value={days.total} label="days showing up" />
      </Row>

      <View style={styles.section}>
        <ThemedText type="smallBold">Then and now</ThemedText>
        {mapChange.length === 0 && pulseChange.length === 0 ? (
          <Card>
            <ThemedText type="small" themeColor="textSecondary">
              Theo checks in on how life feels every two weeks, and you can retake your life map any time. Once there
              are two, you will see here how far you have come.
            </ThemedText>
          </Card>
        ) : (
          <Card>
            {mapChange.length > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                Life map, {new Date(maps[0].takenAt).toLocaleDateString()} to now
              </ThemedText>
            )}
            {mapChange.map((c) => (
              <Change key={`m-${c.key}`} label={c.key} then={c.then} now={c.now} change={c.change} />
            ))}
            {pulseChange.length > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                How life feels, {new Date(data.pulses[0].takenAt).toLocaleDateString()} to now
              </ThemedText>
            )}
            {pulseChange.map((c) => (
              <Change key={`p-${c.key}`} label={pulseLabel(c.key)} then={c.then} now={c.now} change={c.change} />
            ))}
          </Card>
        )}
      </View>

      <View style={styles.section}>
        <ThemedText type="smallBold">Your vision, coming into colour</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Each habit you do adds colour to its area, and earned colour never fades. Full colour at {FULL_COLOUR_AT}.
        </ThemedText>
        {activeAreas.length === 0 && (
          <Card>
            <ThemedText>Your vision picture appears here after you meet your coach.</ThemedText>
          </Card>
        )}
        {activeAreas.map((area) => (
          <VisionPanel
            key={area}
            area={area}
            level={colour[area]}
            scene={scenes.find((s) => s.area.toLowerCase() === area.toLowerCase())?.scene}
            sketch={theme.sketch}
          />
        ))}
      </View>

      {data.habits.length > 0 && (
        <View style={styles.section}>
          <ThemedText type="smallBold">Last 14 days</ThemedText>
          {data.habits.map((habit) => {
            const s = habitStats(habit, data.log);
            return (
              <Card key={habit.id}>
                <Row style={styles.between}>
                  <ThemedText type="smallBold" style={styles.flex}>
                    {habit.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {s.doneThisWeek}/{s.plannedThisWeek} this week
                  </ThemedText>
                </Row>
                <Row style={styles.dots}>
                  {s.days.map((d) => (
                    <View
                      key={d.key}
                      accessibilityLabel={`${d.key}: ${d.status ?? 'not logged'}`}
                      style={[
                        styles.dot,
                        {
                          backgroundColor:
                            d.status === 'done'
                              ? AreaColors[habit.area]
                              : d.status === 'missed'
                                ? theme.backgroundSelected
                                : 'transparent',
                          borderColor: d.status === 'done' ? AreaColors[habit.area] : theme.backgroundSelected,
                        },
                      ]}
                    />
                  ))}
                </Row>
                <ThemedText type="small" themeColor="textSecondary">
                  {s.totalDone} done in total{s.missedTwice ? ' · two misses in a row — worth a chat with your coach' : ''}
                </ThemedText>
              </Card>
            );
          })}
        </View>
      )}

    </Screen>
  );
}

/** One encouraging line from Theo, from what's actually there. */
function theoSays(streak: number, grew: number, compared: boolean): string {
  if (compared && grew > 0)
    return `Look at that: ${grew} ${grew === 1 ? 'part of your life has' : 'parts of your life have'} grown since you started. Small steps, friend.`;
  if (streak >= 3) return `${streak} days in a row. This is how a life changes: quietly, one day at a time.`;
  if (streak > 0) return 'You showed up. That is the whole secret, done again tomorrow.';
  return 'Every day you show up counts here. One small habit is enough to begin again.';
}

function Stat({ value, label }: { value: number; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="subtitle">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.statLabel}>
        {label}
      </ThemedText>
    </View>
  );
}

function Change({ label, then, now, change }: { label: string; then: number; now: number; change: number }) {
  const theme = useTheme();
  return (
    <Row style={styles.between}>
      <ThemedText style={styles.flex}>{label}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {then} → {now}
      </ThemedText>
      <ThemedText
        type="smallBold"
        style={[styles.delta, { color: change > 0 ? theme.accent : theme.textSecondary }]}>
        {change > 0 ? `▲ ${change}` : change < 0 ? `▼ ${-change}` : '='}
      </ThemedText>
    </Row>
  );
}

function VisionPanel({ area, level, scene, sketch }: { area: Area; level: number; scene?: string; sketch: string }) {
  const bg = blend(sketch, AreaColors[area], level);
  const strong = level > 0.55;
  return (
    <View style={[styles.panel, { backgroundColor: bg }]}>
      <Row style={styles.between}>
        <ThemedText type="smallBold" style={strong && styles.light}>
          {area}
        </ThemedText>
        <ThemedText type="small" style={strong && styles.light}>
          {Math.round(level * 100)}% in colour
        </ThemedText>
      </Row>
      {scene ? (
        <ThemedText style={[styles.scene, strong && styles.light]}>{scene}</ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  stats: { flexWrap: 'nowrap', gap: Spacing.two },
  stat: { flex: 1, borderRadius: Spacing.three, padding: Spacing.two, alignItems: 'center' },
  statLabel: { textAlign: 'center' },
  delta: { minWidth: 40, textAlign: 'right' },
  between: { justifyContent: 'space-between', flexWrap: 'nowrap' },
  flex: { flex: 1 },
  dots: { gap: Spacing.one, flexWrap: 'nowrap' },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5 },
  panel: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.two, minHeight: 96 },
  scene: { fontStyle: 'italic' },
  light: { color: '#FFFFFF' },
});
