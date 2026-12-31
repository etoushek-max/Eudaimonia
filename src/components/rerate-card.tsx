// In the weekly check-in: Theo asks where some parts of their focus areas are now ("# Rerate").
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { RatingScale } from '@/components/life-map';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { partEnds, type RerateItem } from '@/lib/area-detail';

export function RerateCard({ items, onSend }: { items: RerateItem[]; onSend: (scores: Record<string, number>) => void }) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const key = (i: RerateItem) => `${i.area}|${i.part}`;
  const left = items.filter((i) => !scores[key(i)]).length;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="smallBold">Where are these now?</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          1 is far from what you want, 10 is just how you want it. Go with your gut.
        </ThemedText>
      </View>
      {items.map((i) => (
        <View key={key(i)} style={styles.question}>
          <View style={styles.labelRow}>
            <ThemedText type="small" style={styles.flex}>
              <ThemedText type="smallBold">{i.part}</ThemedText> · {i.area}
            </ThemedText>
            {i.last !== null && (
              <ThemedText type="small" themeColor="textSecondary">
                last time {i.last}
              </ThemedText>
            )}
          </View>
          <RatingScale label={i.part} ends={partEnds(i.part)} value={scores[key(i)]} onChange={(n) => setScores((s) => ({ ...s, [key(i)]: n }))} />
        </View>
      ))}
      <Button label={left ? `${left} to go` : 'Send'} disabled={left > 0} onPress={() => onSend(scores)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three },
  header: { gap: Spacing.half },
  question: { gap: Spacing.two },
  labelRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
