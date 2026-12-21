// Me: who you want to become (life map, Vision Profile), your week, and settings. Everything here is
// written by talking to Theo; this tab is for looking, with a few shortcuts.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, useWindowDimensions, View } from 'react-native';

import { FinishSetup } from '@/components/finish-setup';
import { LifeMapWheel } from '@/components/life-map';
import { ProfileView } from '@/components/profile-view';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, notify, Row, Screen } from '@/components/ui';
import { ZoomInPrompt } from '@/components/zoom-in';
import { Spacing } from '@/constants/theme';
import { addHabitsToCalendar } from '@/lib/calendar';
import { dateKey } from '@/lib/dates';
import { HOME } from '@/lib/routes';
import { isSetupComplete } from '@/lib/setup';
import { weekKeys } from '@/lib/week';
import { useStore } from '@/state/store';

export default function MeScreen() {
  const { data, loaded } = useStore();
  const [discreet, setDiscreet] = useState(false);
  const { width } = useWindowDimensions();
  if (!loaded) return <Screen>{null}</Screen>;
  // During setup (opened from "Main menu"): nothing to use yet, just a nudge back to the coach.
  if (!isSetupComplete(data)) return <FinishSetup title="Me" />;

  const latest = data.lifeMaps.at(-1);
  const previous = data.lifeMaps.at(-2);
  // Only outline the last map if it measured the same thing (potential vs. older satisfaction maps).
  const comparable =
    previous && (previous.scale ?? 'satisfaction') === (latest?.scale ?? 'satisfaction') ? previous : undefined;
  const keys = weekKeys(new Date());
  const thisWeek = data.plan.filter((p) => keys.includes(p.date));
  const left = thisWeek.filter((p) => !p.done && p.date >= dateKey()).length;
  const talk = (start?: string) =>
    router.navigate(start ? { pathname: HOME as '/', params: { start } } : HOME);

  const addToCalendar = async () => {
    try {
      await addHabitsToCalendar(data.habits, discreet);
    } catch (e) {
      notify('Calendar', e instanceof Error ? e.message : 'Could not open the calendar file.');
    }
  };

  return (
    <Screen>
      <Row style={styles.between}>
        <ThemedText type="subtitle">Me</ThemedText>
        <Button label="Settings" kind="secondary" small onPress={() => router.push('/settings')} />
      </Row>

      {latest && (
        <Card>
          <ThemedText type="smallBold">My life map</ThemedText>
          {/* Edge to edge in the card, so the full area names fit around the wheel. */}
          <View style={[styles.center, styles.bleed]}>
            <LifeMapWheel
              size={Math.min(420, width - 34)}
              scores={latest.scores}
              focus={latest.focus}
              previous={comparable?.scores}
            />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Taken {new Date(latest.takenAt).toLocaleDateString()}
            {comparable ? `. Green and red: change since ${new Date(comparable.takenAt).toLocaleDateString()}` : ''}. Gold is where you
            want to grow first.
          </ThemedText>
          <Button
            label="Update my life map"
            kind="secondary"
            onPress={() => router.navigate({ pathname: HOME as '/', params: { lifemap: 'retake' } })}
          />
        </Card>
      )}

      <ZoomInPrompt />

      <Card>
        <Row style={styles.between}>
          <ThemedText type="smallBold">Calendar</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {thisWeek.length === 0 ? 'Nothing planned yet' : `${left} still to do`}
          </ThemedText>
        </Row>
        <Row>
          <Button label="Open calendar" kind="secondary" small onPress={() => router.push('/week')} />
          <Button label="Plan it with Theo" kind="secondary" small onPress={() => talk('plan')} />
        </Row>
      </Card>

      {data.profile && (
        <Card>
          <ThemedText type="smallBold">My vision</ThemedText>
          {data.profileUpdatedAt && (
            <ThemedText type="small" themeColor="textSecondary">
              Last updated {new Date(data.profileUpdatedAt).toLocaleDateString()}. Theo updates it as you talk.
            </ThemedText>
          )}
          <ProfileView profile={data.profile} />
          <Button label="Talk to Theo about my vision" kind="secondary" onPress={() => talk()} />
        </Card>
      )}

      {data.habits.length > 0 && (
        <Card>
          <ThemedText type="smallBold">Habits in my calendar</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Adds each habit as an event at its time, with a line of encouragement in the title.
          </ThemedText>
          <Row style={styles.between}>
            <ThemedText type="small">Discreet titles (for shared calendars)</ThemedText>
            <Switch value={discreet} onValueChange={setDiscreet} />
          </Row>
          <Button label="Add habits to my calendar" kind="secondary" onPress={addToCalendar} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'center' },
  center: { alignItems: 'center' },
  bleed: { marginHorizontal: -(Spacing.three + Spacing.one) },
});
