// "Where to start": for each focus area, the parts with the most room to grow and one tiny first step
// each, with a tap to start it with Theo. Shown at the end of the life map (first open) and on Progress.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AreaDetail } from '@/lib/area-detail';
import type { LifeMap } from '@/lib/life-map';
import { HOME } from '@/lib/routes';
import { startingSteps, type StartingStep } from '@/lib/starting-steps';

const startWithTheo = (s: StartingStep) =>
  router.navigate({ pathname: HOME as '/', params: { start: 'step', area: s.area, part: s.part } });
const zoom = (area: string) => router.push({ pathname: '/zoom', params: { area } });

export function StartingSteps({
  map,
  details,
  onStep = startWithTheo,
  title = 'Where to start',
}: {
  map: LifeMap | null | undefined;
  details: AreaDetail[];
  /** Tapping a step; by default it opens Theo with that step. Null hides the buttons (during setup). */
  onStep?: ((s: StartingStep) => void) | null;
  title?: string;
}) {
  const theme = useTheme();
  const areas = startingSteps(map, details);
  if (!areas.length) return null;

  return (
    <View style={styles.wrap}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {areas.map((a) => (
        <Card key={a.area}>
          <ThemedText type="smallBold" style={{ color: theme.accent }}>
            {a.area}
            {a.overall ? ` · ${a.overall}/10` : ''}
          </ThemedText>
          {!a.zoomed ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Zoom in to see which parts of {a.area.toLowerCase()} have the most room to grow.
              </ThemedText>
              {onStep !== null && <Button label={`Zoom in on ${a.area}`} kind="secondary" small onPress={() => zoom(a.area)} />}
            </>
          ) : a.steps.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Every part is close to your potential. Theo can help you keep it there.
            </ThemedText>
          ) : (
            a.steps.map((s) => (
              <View key={s.part} style={styles.step}>
                <ThemedText type="small">
                  <ThemedText type="smallBold">{s.part}</ThemedText>
                  {` · ${s.score}/10${s.mostImportant ? ' · matters most to you' : ''}`}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  First step: {s.idea}
                </ThemedText>
                {onStep && <Button label="Start this with Theo" kind="secondary" small onPress={() => onStep(s)} />}
              </View>
            ))
          )}
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  step: { gap: Spacing.one, paddingTop: Spacing.two },
});
