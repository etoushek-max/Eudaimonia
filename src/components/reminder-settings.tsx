// Settings → Reminders: turn them on, choose how often check-ins come, which nudges to get, and see
// the touchpoints the coach picked this week (and why).
import { StyleSheet, Switch, View } from 'react-native';

import { dayOf } from '@/lib/dates';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, notify, Pill, Row } from '@/components/ui';
import { sendTestNotification } from '@/lib/notifications';
import { fromKey } from '@/lib/week';
import type { CheckinFrequency } from '@/lib/reminders';
import { useReminders } from '@/state/reminders';

const FREQUENCIES: { value: CheckinFrequency; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'every-other-day', label: 'Every other day' },
  { value: 'off', label: 'No check-ins' },
];
const TIMES = ['18:00', '19:00', '20:00', '21:00'];

export function ReminderSettings() {
  const { supported, settings: s, lines, scheduled, enable, update } = useReminders();

  if (!supported) {
    return (
      <Card>
        <ThemedText type="smallBold">Reminders</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Reminders work in the phone app. Open Eudaimonia on your phone to turn them on.
        </ThemedText>
      </Card>
    );
  }

  const turnOn = async () => {
    if (!(await enable()))
      notify('Notifications are off', 'To get reminders, allow notifications for Eudaimonia in your phone’s Settings.');
  };

  if (!s.enabled) {
    return (
      <Card>
        <ThemedText type="smallBold">Reminders</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          An evening check-in on your day, and gentle nudges for the things you planned, written by your coach in
          your words. You choose how often.
        </ThemedText>
        <Button label="Turn on reminders" kind="secondary" onPress={turnOn} />
      </Card>
    );
  }

  const nudges = lines?.nudges.filter((n) => n.date >= dayOf(lines.writtenAt)) ?? [];
  return (
    <Card>
      <ThemedText type="smallBold">Reminders</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {scheduled === 1 ? '1 reminder' : `${scheduled} reminders`} set for the next 7 days.
      </ThemedText>

      <ThemedText type="small">Evening check-in</ThemedText>
      <Row>
        {FREQUENCIES.map((f) => (
          <Pill key={f.value} label={f.label} selected={s.checkins === f.value} onPress={() => update({ checkins: f.value })} />
        ))}
      </Row>
      {s.checkins !== 'off' && (
        <Row>
          {TIMES.map((t) => (
            <Pill key={t} label={t} selected={s.checkinTime === t} onPress={() => update({ checkinTime: t })} />
          ))}
        </Row>
      )}

      <Toggle
        label="Tasks from your week plan"
        value={s.planNudges}
        onChange={(planNudges) => update({ planNudges })}
      />
      <Toggle
        label="A nudge at each habit’s time"
        hint="Fades once a habit sticks."
        value={s.habitNudges}
        onChange={(habitNudges) => update({ habitNudges })}
      />
      <Toggle
        label="Extra nudges from your coach"
        hint={`At most 3 a week, never ${s.quietStart}–${s.quietEnd}, chosen from your goals.`}
        value={s.coachNudges}
        onChange={(coachNudges) => update({ coachNudges })}
      />
      <Toggle
        label="Discreet wording"
        hint="“Your check-in is ready”, for screens others can see."
        value={s.discreet}
        onChange={(discreet) => update({ discreet })}
      />

      {s.coachNudges && !s.discreet && nudges.length > 0 && (
        <View style={styles.nudges}>
          <ThemedText type="small">Your coach plans to check in:</ThemedText>
          {nudges.map((n) => (
            <ThemedText key={`${n.date}${n.time}`} type="small" themeColor="textSecondary">
              {fromKey(n.date).toLocaleDateString(undefined, { weekday: 'short' })} {n.time} — {n.why || n.text}
            </ThemedText>
          ))}
        </View>
      )}

      <Row>
        <Button
          label="Send me a test"
          kind="secondary"
          small
          onPress={async () =>
            notify(
              'Test reminder',
              (await sendTestNotification().catch(() => false))
                ? 'It arrives in about 5 seconds.'
                : 'Notifications are off for Eudaimonia. Turn them on in your phone’s Settings.',
            )
          }
        />
        <Button label="Turn off reminders" kind="secondary" small onPress={() => update({ enabled: false })} />
      </Row>
    </Card>
  );
}

function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Row style={styles.toggle}>
      <View style={styles.flex}>
        <ThemedText type="small">{label}</ThemedText>
        {hint ? (
          <ThemedText type="small" themeColor="textSecondary">
            {hint}
          </ThemedText>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </Row>
  );
}

const styles = StyleSheet.create({
  toggle: { justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'center' },
  flex: { flex: 1 },
  nudges: { gap: 2 },
});
