// Settings → Accountability partner: turn it on, add a number for texts, and (optionally) a buddy.
// The ladder itself runs on the server (src/lib/accountability.ts); this is only consent and settings.
import { useState } from 'react';
import { StyleSheet, Switch, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, notify, Pill, Row } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAccountability, type AccountabilityPatch, type ConsentStatus } from '@/state/accountability';
import { useReminders } from '@/state/reminders';

const MISSES = [2, 3, 4, 5];

const statusLine = (s: ConsentStatus, who: string) =>
  s === 'pending'
    ? `Waiting for ${who} to reply YES to the text.`
    : s === 'active'
      ? 'Confirmed.'
      : s === 'stopped'
        ? `${who === 'you' ? 'You' : who} replied STOP, so no texts. Save the number again to re-invite.`
        : '';

export function AccountabilitySettings() {
  const { available, settings: s, save, testPush } = useAccountability();
  const { settings: reminders } = useReminders();
  const theme = useTheme();
  const input = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];
  const [busy, setBusy] = useState(false);
  // Edits in progress; null shows what's saved.
  const [draftPhone, setPhone] = useState<string | null>(null);
  const [draftBuddyName, setBuddyName] = useState<string | null>(null);
  const [draftBuddyPhone, setBuddyPhone] = useState<string | null>(null);
  const phone = draftPhone ?? s?.smsPhone ?? '';
  const buddyName = draftBuddyName ?? s?.buddyName ?? '';
  const buddyPhone = draftBuddyPhone ?? s?.buddyPhone ?? '';

  const run = async (patch: AccountabilityPatch, done?: string) => {
    setBusy(true);
    const error = await save(patch);
    setBusy(false);
    if (error) return notify('Couldn’t save that', error);
    setPhone(null);
    setBuddyName(null);
    setBuddyPhone(null);
    if (done) notify('Sent', done);
  };

  if (!available) {
    return (
      <Card>
        <ThemedText type="smallBold">Accountability partner</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Theo can follow up when a plan slips, nudging closer to the time and texting if you want. Sign in on your phone
          to turn it on.
        </ThemedText>
      </Card>
    );
  }

  if (!s) {
    return (
      <Card>
        <ThemedText type="smallBold">Accountability partner</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Loading…
        </ThemedText>
      </Card>
    );
  }

  if (!s.enabled) {
    return (
      <Card>
        <ThemedText type="smallBold">Accountability partner</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Like a coach who notices. Theo nudges you at the time of each habit and plan, follows up if you don’t check in,
          and comes earlier and closer to the time when things have been slipping. Tap Done, Later or Skip right on the
          notification. If something keeps slipping, Theo stops pushing and offers to regroup instead.
        </ThemedText>
        <Button label="Turn on accountability" kind="secondary" disabled={busy} onPress={() => run({ enabled: true })} />
      </Card>
    );
  }

  return (
    <Card>
      <ThemedText type="smallBold">Accountability partner</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        On. Nudges for anything with a set time, never {reminders.quietStart}–{reminders.quietEnd}. Habits that are sticking
        get one nudge; ones that slipped get an earlier heads-up and closer follow-ups.
      </ThemedText>

      <View style={styles.section}>
        <ThemedText type="small">Texts when you don’t answer</ThemedText>
        {s.smsAvailable ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              If a nudge goes unanswered, Theo texts. Reply DONE, LATER or SKIP. At most 2 a day. We’ll text you first to
              confirm: reply YES to agree, STOP any time. Msg & data rates may apply.
            </ThemedText>
            <TextInput
              style={input}
              placeholder="Your mobile number"
              placeholderTextColor={theme.textSecondary}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              value={phone}
              onChangeText={setPhone}
            />
            {statusLine(s.smsStatus, 'you') ? (
              <ThemedText type="small" themeColor="textSecondary">
                {statusLine(s.smsStatus, 'you')}
              </ThemedText>
            ) : null}
            <Row>
              <Button
                label={s.smsPhone ? 'Save number' : 'Text me to confirm'}
                kind="secondary"
                small
                disabled={busy || !phone.trim()}
                onPress={() => run({ smsPhone: phone }, 'Check your messages and reply YES.')}
              />
              {s.smsStatus === 'pending' && (
                <Button label="Resend" kind="secondary" small disabled={busy} onPress={() => run({ resendInvite: 'sms' }, 'Sent again.')} />
              )}
              {s.smsPhone && (
                <Button label="Stop texts" kind="secondary" small disabled={busy} onPress={() => run({ smsPhone: null })} />
              )}
            </Row>
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Texts aren’t set up yet. Push nudges work in the meantime.
          </ThemedText>
        )}
      </View>

      {s.smsAvailable && (
        <View style={styles.section}>
          <ThemedText type="small">A buddy (optional)</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Someone you trust gets one text if things slip a few times in a week, inviting them to check in, never a
            report. Ask them first: they’ll get a text and must reply YES. At most one a week, and Theo gives you a
            heads-up first.
          </ThemedText>
          <TextInput
            style={input}
            placeholder="Their first name"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="words"
            value={buddyName}
            onChangeText={setBuddyName}
          />
          <TextInput
            style={input}
            placeholder="Their mobile number"
            placeholderTextColor={theme.textSecondary}
            keyboardType="phone-pad"
            value={buddyPhone}
            onChangeText={setBuddyPhone}
          />
          {statusLine(s.buddyStatus, s.buddyName ?? 'them') ? (
            <ThemedText type="small" themeColor="textSecondary">
              {statusLine(s.buddyStatus, s.buddyName ?? 'them')}
            </ThemedText>
          ) : null}
          <Row>
            <Button
              label={s.buddyPhone ? 'Save buddy' : 'Invite buddy'}
              kind="secondary"
              small
              disabled={busy || !buddyName.trim() || !buddyPhone.trim()}
              onPress={() => run({ buddyName, buddyPhone }, `We’ve texted ${buddyName.trim()} to ask.`)}
            />
            {s.buddyStatus === 'pending' && (
              <Button label="Resend" kind="secondary" small disabled={busy} onPress={() => run({ resendInvite: 'buddy' }, 'Sent again.')} />
            )}
            {s.buddyPhone && (
              <Button label="Remove buddy" kind="secondary" small disabled={busy} onPress={() => run({ buddyName: null, buddyPhone: null })} />
            )}
          </Row>
          {s.buddyPhone && (
            <>
              <ThemedText type="small">Text them after this many misses in 7 days</ThemedText>
              <Row>
                {MISSES.map((n) => (
                  <Pill key={n} label={String(n)} selected={s.buddyAfterMisses === n} onPress={() => run({ buddyAfterMisses: n })} />
                ))}
              </Row>
              <Row style={styles.toggle}>
                <View style={styles.flex}>
                  <ThemedText type="small">Name the habit</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Off: the text just says “their goal”.
                  </ThemedText>
                </View>
                <Switch
                  value={s.buddySharesHabit}
                  onValueChange={(buddySharesHabit) => run({ buddySharesHabit })}
                  accessibilityLabel="Name the habit in buddy texts"
                />
              </Row>
            </>
          )}
        </View>
      )}

      <Row>
        <Button label="Send a test nudge" kind="secondary" small disabled={busy} onPress={async () => notify('Test nudge', await testPush())} />
        <Button label="Turn off accountability" kind="secondary" small disabled={busy} onPress={() => run({ enabled: false })} />
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  toggle: { justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'center' },
  flex: { flex: 1 },
});
