// One life-map area's progress (?name=Body), opened from Progress: Theo's take, the score over time,
// its habits and tasks, their own picture of it, and a way to ask Theo how to grow it.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PhilosopherGuide } from '@/components/philosopher-guide';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Row, Screen } from '@/components/ui';
import { AreaColors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AREA_PARTS, latestDetails } from '@/lib/area-detail';
import { fromKey } from '@/lib/week';
import { parseVisionPicture } from '@/lib/profile';
import { areaProgress, habitStats, theoOnArea } from '@/lib/progress';
import { HOME } from '@/lib/routes';
import { useStore } from '@/state/store';

const day = (key: string) => fromKey(key).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export default function AreaScreen() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const { data, loaded } = useStore();
  const theme = useTheme();
  if (!loaded) return <Screen underHeader>{null}</Screen>;

  // The name comes from the URL, so only areas on their life map are shown.
  const latest = data.lifeMaps.at(-1);
  if (!name || !latest || typeof latest.scores[name] !== 'number') {
    return (
      <Screen underHeader>
        <ThemedText>That part of your life map isn’t there any more.</ThemedText>
      </Screen>
    );
  }

  const p = areaProgress(name, data);
  const scene = data.profile
    ? parseVisionPicture(data.profile).find((s) => s.area.toLowerCase() === name.toLowerCase())?.scene
    : undefined;
  const parts = latestDetails(data.areaDetails).get(name);
  const askTheo = () => router.navigate({ pathname: HOME as '/', params: { start: 'improve', area: name } });

  return (
    <Screen underHeader>
      <Stack.Screen options={{ title: name }} />
      <PhilosopherGuide message={theoOnArea(name, p)} />
      <Button label="Ask Theo how to improve" onPress={askTheo} />

      <Card>
        <Row style={styles.between}>
          <ThemedText type="smallBold">Your score</ThemedText>
          {p.focus && (
            <ThemedText type="small" style={{ color: theme.accent }}>
              Focus area
            </ThemedText>
          )}
        </Row>
        {p.scores.map((s) => (
          <Row key={s.takenAt} style={styles.between}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.date}>
              {new Date(s.takenAt).toLocaleDateString()}
            </ThemedText>
            <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
              <View style={[styles.fill, { width: `${s.score * 10}%`, backgroundColor: theme.accent }]} />
            </View>
            <ThemedText type="small" style={styles.score}>
              {s.score}/10
            </ThemedText>
          </Row>
        ))}
        <ThemedText type="small" themeColor="textSecondary">
          10 is your full potential here. Retake your life map under Me to add a new score.
        </ThemedText>
      </Card>

      {scene ? (
        <Card>
          <ThemedText type="smallBold">Your picture of it</ThemedText>
          <ThemedText style={styles.scene}>{scene}</ThemedText>
        </Card>
      ) : null}

      {parts ? (
        <Card>
          <ThemedText type="smallBold">Its parts</ThemedText>
          {Object.entries(parts.scores).map(([part, score]) => (
            <Row key={part} style={styles.between}>
              <ThemedText style={styles.flex}>
                {part}
                {parts.mostImportant === part ? ' ★' : ''}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {score}/10
              </ThemedText>
            </Row>
          ))}
        </Card>
      ) : name in AREA_PARTS ? (
        <Button
          label={`Zoom in on ${name}`}
          kind="secondary"
          onPress={() => router.push({ pathname: '/zoom', params: { area: name } })}
        />
      ) : null}

      <Card>
        <ThemedText type="smallBold">Habits</ThemedText>
        {p.habits.length === 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            No habits here yet.
          </ThemedText>
        )}
        {p.habits.map((habit) => {
          const s = habitStats(habit, data.log);
          return (
            <View key={habit.id} style={styles.habit}>
              <Row style={styles.between}>
                <ThemedText style={styles.flex}>{habit.name}</ThemedText>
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
                        backgroundColor: d.status === 'done' ? AreaColors[habit.area] : 'transparent',
                        borderColor: d.status === 'done' ? AreaColors[habit.area] : theme.backgroundSelected,
                      },
                    ]}
                  />
                ))}
              </Row>
              <ThemedText type="small" themeColor="textSecondary">
                {s.totalDone} done in total
              </ThemedText>
            </View>
          );
        })}
      </Card>

      <Card>
        <ThemedText type="smallBold">Tasks done</ThemedText>
        {p.tasksDone.length === 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            Nothing ticked off here yet.
          </ThemedText>
        )}
        {p.tasksDone.slice(0, 20).map((t) => (
          <Row key={t.id} style={styles.between}>
            <ThemedText style={styles.flex}>✓ {t.title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {day(t.date)}
            </ThemedText>
          </Row>
        ))}
        {p.tasksAhead.length > 0 && (
          <>
            <ThemedText type="smallBold">Coming up</ThemedText>
            {p.tasksAhead.slice(0, 10).map((t) => (
              <Row key={t.id} style={styles.between}>
                <ThemedText style={styles.flex}>{t.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {day(t.date)}
                </ThemedText>
              </Row>
            ))}
          </>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'center' },
  flex: { flex: 1 },
  date: { minWidth: 84 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  score: { minWidth: 40, textAlign: 'right' },
  scene: { fontStyle: 'italic' },
  habit: { gap: Spacing.one },
  dots: { gap: Spacing.one, flexWrap: 'nowrap' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
});
