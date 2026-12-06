// After the coach saves a week plan or new habits: "Want these in your calendar?" — and, if reminders
// are off, an offer to turn them on.
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, notify, Row } from '@/components/ui';
import { addHabitsToCalendar } from '@/lib/calendar';
import { dateKey } from '@/lib/dates';
import { useReminders } from '@/state/reminders';
import { useStore } from '@/state/store';

export function CalendarOffer({ plan, habits, onDone }: { plan: boolean; habits: boolean; onDone: () => void }) {
  const { data } = useStore();
  const reminders = useReminders();
  const [added, setAdded] = useState(false);
  const today = dateKey();
  const items = plan ? data.plan.filter((p) => !p.done && p.date >= today) : [];
  const habitList = habits ? data.habits : [];
  if (items.length === 0 && habitList.length === 0) return null;

  const what = [
    items.length ? `${items.length === 1 ? 'this week’s task' : `this week’s ${items.length} tasks`}` : '',
    habitList.length ? `${habitList.length === 1 ? 'your habit' : 'your habits'} as repeating events` : '',
  ]
    .filter(Boolean)
    .join(' and ');
  const offerReminders = reminders.supported && !reminders.settings.enabled;

  const add = async () => {
    try {
      await addHabitsToCalendar(habitList, false, items);
      setAdded(true);
      if (!offerReminders) onDone();
    } catch (e) {
      notify('Calendar', e instanceof Error ? e.message : 'Could not open the calendar file.');
    }
  };
  const remind = async () => {
    if (await reminders.enable()) onDone();
    else notify('Notifications are off', 'To get reminders, allow notifications for Eudaimonia in your phone’s Settings.');
  };

  return (
    <Card>
      <ThemedText type="smallBold">{added ? 'Want reminders too?' : 'Want these in your calendar?'}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {added
          ? 'Your coach can also check in each evening and nudge you before the things you planned.'
          : `I can add ${what} to your phone’s calendar, with an alert at each time.`}
      </ThemedText>
      <Row>
        {!added && <Button label="Add to my calendar" small onPress={add} />}
        {offerReminders && (
          <Button label={added ? 'Yes, remind me' : 'Remind me in the app'} kind="secondary" small onPress={remind} />
        )}
        <Button label="Not now" kind="secondary" small onPress={onDone} />
      </Row>
    </Card>
  );
}
