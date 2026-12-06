// Settings, behind the ⚙ gear on every tab: the setup choices (life map, reminders, influences, coaching tone),
// terms & privacy, and the user's data.
import { router } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';

import { LifeMapWheel } from '@/components/life-map';
import { ReminderSettings } from '@/components/reminder-settings';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, confirm, notify, Row, Screen } from '@/components/ui';
import { AreaBreakdowns } from '@/components/zoom-in';
import { CRISIS_DIRECTORY_URL, TERMS_URL } from '@/lib/consent';
import { INFLUENCES, styleSummary } from '@/lib/influences';
import { HOME } from '@/lib/routes';
import { useAuth } from '@/state/auth';
import { useStore } from '@/state/store';
import { flushSync, stopSyncForSignOut, useSyncStatus, type SyncStatus } from '@/state/sync';

const SYNC_LABEL: Record<SyncStatus, string> = {
  off: '',
  loading: 'Loading…',
  saving: 'Saving…',
  saved: 'Everything is saved.',
  offline: 'Offline: changes are kept here and saved when you’re back online.',
};

const TONE_NAMES = { gentle: 'Gentle', balanced: 'Balanced', direct: 'Straight-talking' } as const;

export default function SettingsScreen() {
  const { data, loaded, resetAll, setTourDone } = useStore();
  const auth = useAuth();
  const sync = useSyncStatus();

  // Save anything waiting, then sign out and clear this device (the account keeps everything).
  const signOut = async () => {
    const userId = auth.session?.user.id;
    if (!userId) return;
    const finish = async () => {
      await stopSyncForSignOut(userId);
      await auth.signOut();
      router.navigate(HOME);
      resetAll();
    };
    if (await flushSync()) {
      confirm('Sign out?', 'Your data stays safe in your account and is removed from this device.', () => void finish());
    } else {
      confirm(
        'Sign out without saving?',
        'Some recent changes haven’t reached your account yet (you may be offline). If you sign out now, they will be lost.',
        () => void finish(),
      );
    }
  };
  if (!loaded) return <Screen underHeader>{null}</Screen>;
  const latest = data.lifeMaps.at(-1);
  const previous = data.lifeMaps.at(-2);
  // Only draw the last map as an outline if it measured the same thing (potential vs. older satisfaction maps).
  const comparable = previous && (previous.scale ?? 'satisfaction') === (latest?.scale ?? 'satisfaction') ? previous : undefined;

  const openTerms = () => {
    if (TERMS_URL) Linking.openURL(TERMS_URL);
    else notify('Terms & conditions', 'Our terms & conditions page is coming soon to our website.');
  };

  return (
    <Screen underHeader>
      <Card>
        <ThemedText type="smallBold">Life map</ThemedText>
        {latest ? (
          <>
            <View style={{ alignItems: 'center' }}>
              <LifeMapWheel scores={latest.scores} focus={latest.focus} previous={comparable?.scores} />
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              Taken {new Date(latest.takenAt).toLocaleDateString()}
              {comparable ? ` · dashed line: ${new Date(comparable.takenAt).toLocaleDateString()}` : ''}. Gold = where you
              want to grow first; the soft light out to the dotted edge is your room for growth. Retake it every month or so to see how your life is shifting.
            </ThemedText>
            <Button
              label="Update my life map"
              kind="secondary"
              onPress={() => router.navigate({ pathname: '/coach', params: { lifemap: 'retake' } })}
            />
          </>
        ) : (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Rate every part of your life in two minutes, and see it at a glance.
            </ThemedText>
            <Button
              label="Take my life map"
              kind="secondary"
              onPress={() => router.navigate({ pathname: '/coach', params: { lifemap: 'retake' } })}
            />
          </>
        )}
      </Card>

      <AreaBreakdowns />

      <ReminderSettings />

      <Card>
        <ThemedText type="smallBold">Influences & coaching style</ThemedText>
        {data.influences ? (
          <>
            <ThemedText type="small">
              Love:{' '}
              {[
                ...INFLUENCES.filter((i) => data.influences?.ratings[i.id] === 'love').map((i) => `${i.symbol} ${i.name}`),
                ...data.influences.own.map((o) => o.name),
              ].join(', ') || '—'}
            </ThemedText>
            <ThemedText type="small">
              Not for me:{' '}
              {INFLUENCES.filter((i) => data.influences?.ratings[i.id] === 'no')
                .map((i) => i.name)
                .join(', ') || '—'}
            </ThemedText>
            {data.influences.others ? <ThemedText type="small">Also: {data.influences.others}</ThemedText> : null}
            <ThemedText type="small">Coach tone: {TONE_NAMES[data.influences.tone]}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {styleSummary(data.influences.ratings)}
            </ThemedText>
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Tell your coach who you already learn from, so it can speak your language.
          </ThemedText>
        )}
        <Button
          label={data.influences ? 'Update my influences & coaching style' : 'Choose my influences & coaching style'}
          kind="secondary"
          onPress={() => router.navigate({ pathname: '/coach', params: { influences: 'edit' } })}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">Terms & privacy</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {data.consent
            ? `You agreed to our terms on ${new Date(data.consent.agreedAt).toLocaleDateString()}.`
            : 'Our terms & conditions.'}
        </ThemedText>
        <Pressable accessibilityRole="link" onPress={openTerms}>
          <ThemedText type="linkPrimary">Read our terms & conditions →</ThemedText>
        </Pressable>
      </Card>

      <Card>
        <ThemedText type="smallBold">Get help now</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          If you’re struggling or in crisis, please reach out to a person right now: call or text 988 in the US or
          Canada, or your local emergency number.
        </ThemedText>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(CRISIS_DIRECTORY_URL)}>
          <ThemedText type="linkPrimary">Find a line near you (findahelpline.com) →</ThemedText>
        </Pressable>
      </Card>

      <Card>
        <ThemedText type="smallBold">Find your way around</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Theo walks you through each tab again.
        </ThemedText>
        <Row>
          <Button
            label="Show me around again"
            kind="secondary"
            small
            onPress={() => {
              setTourDone(false);
              router.navigate(HOME);
            }}
          />
        </Row>
      </Card>

      <Card>
        <ThemedText type="smallBold">Your data</ThemedText>
        {auth.session ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Signed in as {auth.session.user.email}. {SYNC_LABEL[sync]} Your data is kept on this device and in your
              private account, so it follows you to any device. Your conversations and voice notes are sent to an AI
              model (OpenAI’s GPT-5 mini) to generate the coach’s replies.
            </ThemedText>
            <Row>
              <Button label="Sign out" kind="secondary" small onPress={signOut} />
            </Row>
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            In this prototype everything is stored only on this device. Your conversations and voice notes are sent to
            an AI model (OpenAI’s GPT-5 mini) to generate the coach’s replies.
          </ThemedText>
        )}
        <Row>
          <Button
            label="Delete all my data"
            kind="danger"
            small
            onPress={() =>
              confirm(
                'Delete everything?',
                auth.session
                  ? 'Your vision, habits, history and conversations will be permanently deleted from this device and from your account. This can’t be undone.'
                  : 'Your vision, habits, history and conversations will be permanently deleted from this device.',
                () => {
                  // Start over at Setup once they agree to the terms again.
                  router.navigate(HOME);
                  resetAll();
                },
              )
            }
          />
        </Row>
      </Card>
    </Screen>
  );
}
