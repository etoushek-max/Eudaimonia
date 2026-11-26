// Tappable answers under the coach's latest message: pick one, or tap in order to rank.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Pill, Row } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { rankedAnswer, type Choices } from '@/lib/choices';

export function QuickReplies({ choices, onSend }: { choices: Choices; onSend: (text: string) => void }) {
  const [order, setOrder] = useState<string[]>([]);

  if (choices.mode === 'pick') {
    return (
      <Row style={styles.wrap}>
        {choices.options.map((o) => (
          <Pill key={o} label={o} onPress={() => onSend(o)} />
        ))}
      </Row>
    );
  }

  // Tapping a ranked option again takes it out of the order.
  const toggle = (o: string) => setOrder((cur) => (cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o]));
  const complete = order.length === choices.options.length;
  return (
    <View style={styles.rank}>
      <ThemedText type="small" themeColor="textSecondary">
        Tap them in order, most important first.
      </ThemedText>
      <Row>
        {choices.options.map((o) => {
          const place = order.indexOf(o);
          return (
            <Pill
              key={o}
              label={place >= 0 ? `${place + 1}. ${o}` : o}
              selected={place >= 0}
              onPress={() => toggle(o)}
            />
          );
        })}
      </Row>
      {order.length > 0 && (
        <Row>
          <Button label="Send my order" small disabled={!complete} onPress={() => onSend(rankedAnswer(order))} />
          <Button label="Start again" kind="secondary" small onPress={() => setOrder([])} />
        </Row>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Lined up with the coach's bubble, past its small face (30) and the gap.
  wrap: { paddingLeft: 30 + Spacing.two },
  rank: { gap: Spacing.two, paddingLeft: 30 + Spacing.two },
});
