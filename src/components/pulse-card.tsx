// The flourishing pulse, shown in the chat when the coach asks for it: six quick 1–10 taps.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { RatingScale } from '@/components/life-map';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parsePulse, PULSE_QUESTIONS, type Pulse, type PulseKey } from '@/lib/pulse';

export function PulseCard({ previous, onSend }: { previous: Pulse | null; onSend: (pulse: Pulse) => void }) {
  const theme = useTheme();
  const [scores, setScores] = useState<Partial<Record<PulseKey, number>>>({});
  const [comment, setComment] = useState('');
  const left = PULSE_QUESTIONS.filter((q) => scores[q.key] === undefined).length;

  const send = () => {
    const pulse = parsePulse({ scores, comment, takenAt: new Date().toISOString() });
    if (pulse) onSend(pulse);
  };

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="smallBold">Your flourishing pulse · 6 quick questions</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          1 = not at all, 10 = completely. Go with your gut.
        </ThemedText>
      </View>
      {PULSE_QUESTIONS.map((q) => (
        <View key={q.key} style={styles.question}>
          <View style={styles.labelRow}>
            <ThemedText type="small" style={styles.flex}>
              {q.question}
            </ThemedText>
            {previous && (
              <ThemedText type="small" themeColor="textSecondary">
                last time {previous.scores[q.key]}
              </ThemedText>
            )}
          </View>
          <RatingScale
            label={q.label}
            value={scores[q.key]}
            onChange={(n) => setScores((s) => ({ ...s, [q.key]: n }))}
          />
        </View>
      ))}
      <TextInput
        style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        placeholder="Anything you'd like to add? (optional)"
        placeholderTextColor={theme.textSecondary}
        value={comment}
        onChangeText={setComment}
        maxLength={200}
      />
      <Button label={left ? `${left} to go` : 'Send my pulse'} disabled={left > 0} onPress={send} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three },
  header: { gap: Spacing.half },
  question: { gap: Spacing.two },
  labelRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  flex: { flex: 1 },
  input: {
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: Spacing.three,
    fontSize: 16,
  },
});
