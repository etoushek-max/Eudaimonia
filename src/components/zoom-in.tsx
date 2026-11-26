// Ways into "zoom in": the daily prompt on Today and the list of area breakdowns in Settings.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Row } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AREA_PARTS, latestDetails, nextZoomIn } from '@/lib/area-detail';
import { useStore } from '@/state/store';

const openZoom = (area: string) => router.push({ pathname: '/zoom', params: { area } });

/** On Today: at most one area a day, focus areas first. */
export function ZoomInPrompt() {
  const { data } = useStore();
  const theme = useTheme();
  const map = data.lifeMaps.at(-1) ?? null;
  const area = nextZoomIn(map, data.lifeMaps.at(-2) ?? null, data.areaDetails);
  if (!area) return null;
  const overall = map?.scores[area];

  return (
    <Card style={{ backgroundColor: theme.accentSoft, borderColor: theme.accentSoft }}>
      <ThemedText type="smallBold">🔍 Zoom in on {area} · 1 minute</ThemedText>
      <ThemedText type="small">
        {overall ? `You rated ${area} ${overall}/10. ` : ''}Break it into its parts (
        {AREA_PARTS[area].join(', ').toLowerCase()}, or your own) so your coach knows where to start.
      </ThemedText>
      <Button label={`Zoom in on ${area}`} onPress={() => openZoom(area)} />
    </Card>
  );
}

/** In Settings: every area that can be broken down, with its latest breakdown. */
export function AreaBreakdowns() {
  const { data } = useStore();
  const latest = latestDetails(data.areaDetails);

  return (
    <Card>
      <ThemedText type="smallBold">Area breakdowns</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Zoom in on an area to rate its parts. Add your own parts any time.
      </ThemedText>
      {Object.keys(AREA_PARTS).map((area) => {
        const detail = latest.get(area);
        return (
          <View key={area} style={styles.area}>
            <Row style={styles.between}>
              <View style={styles.flex}>
                <ThemedText type="smallBold">{area}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {detail
                    ? Object.entries(detail.scores)
                        .map(([part, score]) => `${part} ${score}`)
                        .join(' · ')
                    : 'Not broken down yet'}
                </ThemedText>
              </View>
              <Button label={detail ? 'Update' : 'Zoom in'} kind="secondary" small onPress={() => openZoom(area)} />
            </Row>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  area: { paddingTop: Spacing.two },
  between: { justifyContent: 'space-between', flexWrap: 'nowrap' },
  flex: { flex: 1 },
});
