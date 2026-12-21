// Pieces of the coach chat: the empty-state intro, message bubbles and the coach's presence line.
import { StyleSheet, View } from 'react-native';

import { CoachAvatar, type CoachMood } from '@/components/coach-avatar';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Row } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { withoutChoices } from '@/lib/choices';
import { withoutHabitLog } from '@/lib/daily';
import { messageText, withoutProfile } from '@/lib/profile';
import { withoutPulseRequest } from '@/lib/pulse';
import { withoutRerate } from '@/lib/area-detail';
import type { ChatMessage } from '@/lib/types';
import { withoutWeekPlan } from '@/lib/week';

export function Intro({
  tab,
  hasProfile,
  hasHabits,
  onStart,
}: {
  tab: 'coach' | 'checkin';
  hasProfile: boolean;
  hasHabits: boolean;
  onStart: (text: string) => void;
}) {
  if (tab === 'checkin') {
    return (
      <Card>
        <IntroFace />
        <ThemedText type="smallBold">Today’s check-in</ThemedText>
        <ThemedText>
          {hasHabits
            ? 'Mark your habits on the Today tab first, then check in. It takes under a minute.'
            : 'Once you have habits, check in here each day. It takes under a minute.'}
        </ThemedText>
        <Button label="Start check-in" onPress={() => onStart('Check-in for today.')} />
      </Card>
    );
  }
  return (
    <Card>
      <IntroFace />
      <ThemedText type="smallBold">{hasProfile ? 'Talk to your coach' : 'Meet your coach'}</ThemedText>
      <ThemedText>
        {hasProfile
          ? 'Talk through a miss, plan your week, or ask for your weekly review.'
          : "A relaxed chat, at your own pace. We'll start with what matters most to you. Type, or tap 🎙 to answer by voice."}
      </ThemedText>
      <Button
        label={hasProfile ? 'Start a conversation' : "Let's begin"}
        onPress={() => onStart(hasProfile ? 'Hi coach.' : "Hi! I'm ready to start.")}
      />
    </Card>
  );
}

export function Bubble({ message }: { message: ChatMessage }) {
  const theme = useTheme();
  const mine = message.role === 'user';
  const { text: withoutVision, hadProfile } = withoutProfile(messageText(message));
  const { text: withoutLog, hadLog, hadCommitments } = withoutHabitLog(withoutVision);
  const { text: withoutPlan, hadPlan } = withoutWeekPlan(withoutLog);
  // Removing blocks can leave runs of blank lines between the coach's sentences.
  const text = withoutRerate(withoutPulseRequest(withoutChoices(withoutPlan)))
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim();
  if (!text && !hadProfile && !hadPlan && !hadLog && !hadCommitments) return null;
  const bubble = (
    <View
      style={[
        styles.bubble,
        mine
          ? { alignSelf: 'flex-end', backgroundColor: theme.accent }
          : { backgroundColor: theme.backgroundElement, flexShrink: 1, maxWidth: undefined },
      ]}>
      {text ? (
        <ThemedText selectable style={mine ? { color: theme.onAccent } : undefined}>
          {text}
        </ThemedText>
      ) : null}
      {hadProfile && (
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          ✓ Vision Profile saved, see the Me tab
        </ThemedText>
      )}
      {hadPlan && (
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          ✓ Week plan saved to your calendar
        </ThemedText>
      )}
      {hadLog && (
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          ✓ Ticked off on Today
        </ThemedText>
      )}
      {hadCommitments && (
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          ✓ Added to your week. Theo will check in on it
        </ThemedText>
      )}
    </View>
  );
  if (mine) return bubble;
  return (
    <View style={styles.coachRow}>
      <CoachAvatar size={30} />
      {bubble}
    </View>
  );
}

const MOOD_TEXT: Record<CoachMood, string> = {
  idle: 'Here with you',
  thinking: 'Thinking…',
  listening: 'Listening…',
};

/** The coach's presence above the chat: its face, and what it's doing right now. */
export function Presence({ mood }: { mood: CoachMood }) {
  return (
    <Row style={styles.presence}>
      <CoachAvatar size={48} mood={mood} />
      <View>
        <ThemedText type="smallBold">Your coach</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {MOOD_TEXT[mood]}
        </ThemedText>
      </View>
    </Row>
  );
}

function IntroFace() {
  return (
    <View style={styles.introFace}>
      <CoachAvatar size={96} />
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '88%',
    borderRadius: Spacing.four - Spacing.one,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  coachRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    alignSelf: 'flex-start',
    maxWidth: '92%',
  },
  presence: { alignItems: 'center', gap: Spacing.three, paddingBottom: Spacing.two, flexWrap: 'nowrap' },
  introFace: { alignItems: 'center', paddingVertical: Spacing.two },
});
