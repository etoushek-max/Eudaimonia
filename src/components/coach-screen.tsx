// The coach chat: the Coach tab, and (with `onboarding`) the full-screen first-run flow.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { CalendarOffer } from '@/components/calendar-offer';
import { CoachAvatar, type CoachMood } from '@/components/coach-avatar';
import { InfluencesForm } from '@/components/influences-form';
import { LifeMapForm } from '@/components/life-map';
import { MicButton } from '@/components/mic-button';
import { PhilosopherGuide } from '@/components/philosopher-guide';
import { PulseCard } from '@/components/pulse-card';
import { SignIn } from '@/components/sign-in';
import { QuickReplies } from '@/components/quick-replies';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, confirm, Pill, Row, Screen } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { askCoach, type CoachMode } from '@/lib/coach-client';
import { recentDetails } from '@/lib/area-detail';
import { extractChoices, withoutChoices } from '@/lib/choices';
import { dateKey } from '@/lib/dates';
import type { Influences } from '@/lib/influences';
import type { LifeMap } from '@/lib/life-map';
import { extractProfile, messageText, withoutProfile } from '@/lib/profile';
import { todaySummary } from '@/lib/progress';
import { hasPulseRequest, pulseAnswer, recentPulses, withoutPulseRequest, type Pulse } from '@/lib/pulse';
import type { ChatMessage } from '@/lib/types';
import { extractWeekPlan, weekSummary, withoutWeekPlan } from '@/lib/week';
import { HOME } from '@/lib/routes';
import { useAuth } from '@/state/auth';
import { useStore } from '@/state/store';

type Tab = 'coach' | 'checkin';

export function CoachScreen({ onboarding = false }: { onboarding?: boolean }) {
  const params = useLocalSearchParams<{
    tab?: string;
    start?: string;
    lifemap?: string;
    influences?: string;
  }>();
  const { data, loaded, setCoachThread, setCheckin, saveProfile, addLifeMap, setWeekPlan, setInfluences, addPulse } =
    useStore();
  // First-time onboarding: life map first, then "Make it yours", then the first session.
  const [pendingMap, setPendingMap] = useState<LifeMap | null>(null);
  const [showInfluences, setShowInfluences] = useState(false);
  // "Already have an account? Sign in" at the very start of onboarding.
  const [returning, setReturning] = useState(false);
  const auth = useAuth();
  const needsSignIn = auth.enabled && !auth.session;
  const autoStarted = useRef(false);
  const theme = useTheme();
  // A ?tab=checkin link from the Welcome screen wins until the user picks a tab here.
  const [chosen, setChosen] = useState<Tab>('coach');
  const tab: Tab = !onboarding && params.tab === 'checkin' ? 'checkin' : chosen;
  const setTab = (t: Tab) => {
    setChosen(t);
    if (params.tab) router.setParams({ tab: undefined });
  };
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [calendarDone, setCalendarDone] = useState(-1);
  const list = useRef<FlatList<ChatMessage>>(null);

  const today = dateKey();
  const thread = tab === 'checkin' ? (data.checkins[today] ?? []) : data.coachThread;
  const saveThread = (messages: ChatMessage[]) =>
    tab === 'checkin' ? setCheckin(today, messages) : setCoachThread(messages);

  const send = async (text: string, mode?: CoachMode, newMap?: LifeMap, newInfluences?: Influences, newPulse?: Pulse) => {
    const content = text.trim();
    if (!content || busy) return;
    const messages: ChatMessage[] = [...thread, { role: 'user', content }];
    await run(messages, mode, newMap, newInfluences, newPulse);
  };

  const run = async (
    messages: ChatMessage[],
    mode?: CoachMode,
    newMap?: LifeMap,
    newInfluences?: Influences,
    newPulse?: Pulse,
  ) => {
    // A map saved this moment isn't in `data` yet, so it's passed in directly.
    const maps = newMap ? [...data.lifeMaps, newMap] : data.lifeMaps;
    setDraft('');
    setError(null);
    saveThread(messages);
    setBusy(true);
    try {
      const reply = await askCoach({
        mode: mode ?? (tab === 'checkin' ? 'checkin' : data.profile ? 'chat' : 'onboarding'),
        messages,
        profile: data.profile,
        habitLog: todaySummary(data.habits, data.log),
        weekPlan: weekSummary(data.plan, data.habits, data.log),
        lifeMap: maps.at(-1) ?? null,
        previousLifeMap: maps.at(-2) ?? null,
        influences: newInfluences ?? data.influences,
        areaDetails: recentDetails(data.areaDetails),
        // A pulse sent this moment isn't in `data` yet, so it's passed in directly.
        pulses: recentPulses(newPulse ? [...data.pulses, newPulse] : data.pulses),
      });
      saveThread([...messages, { role: 'assistant', content: reply.content }]);
      const profile = extractProfile(reply.text);
      if (profile) saveProfile(profile);
      const plan = extractWeekPlan(reply.text);
      if (plan?.length) setWeekPlan(plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  // Deep links: ?start=review (Progress screen), ?start=plan (Week screen)
  useEffect(() => {
    if ((params.start === 'review' || params.start === 'plan') && tab === 'coach' && !busy) {
      const start = params.start;
      router.setParams({ start: undefined });
      if (start === 'review') send("Let's do my weekly review.", 'review');
      else send("Let's plan my week.", 'plan');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.start, tab]);

  useEffect(() => {
    const t = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [thread.length, busy]);

  // Onboarding: once the life map and "make it yours" are saved (and they're signed in, when accounts
  // are on), the first session opens from their map without another tap.
  const readyToStart =
    onboarding && loaded && !needsSignIn && data.lifeMaps.length > 0 && data.coachThread.length === 0 && !data.profile;
  useEffect(() => {
    if (readyToStart && !autoStarted.current && !busy) {
      autoStarted.current = true;
      send("I've filled in my life map.", 'onboarding');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyToStart]);

  const lastIsUser = thread.length > 0 && thread[thread.length - 1].role === 'user';
  // Buttons for the coach's latest question, if it offered choices. They go once it's answered.
  const last = thread.at(-1);
  const lastText = last?.role === 'assistant' && !busy ? messageText(last) : '';
  // The pulse card wins over buttons if the coach asked for both.
  const askPulse = !!lastText && hasPulseRequest(lastText);
  const choices = lastText && !askPulse ? extractChoices(lastText) : null;
  // The coach just saved a plan or habits: offer to put them in the calendar (once per reply).
  const savedPlan = !!lastText && withoutWeekPlan(lastText).hadPlan;
  const savedHabits = !!lastText && withoutProfile(lastText).hadProfile && data.habits.length > 0;
  const offerCalendar = (savedPlan || savedHabits) && calendarDone !== thread.length;
  if (!loaded) return <Screen scroll={false}>{null}</Screen>;

  // Onboarding starts visually with the life map, not a blank chat. ?lifemap=retake re-measures it.
  if (tab === 'coach' && !onboarding && params.influences === 'edit') {
    const leave = () => {
      router.setParams({ influences: undefined });
      // Back to where they came from: Settings after setup, the Setup tab during it.
      router.navigate(data.profile ? '/settings' : HOME);
    };
    return (
      <Screen>
        <InfluencesForm
          initial={data.influences}
          finishLabel="Save"
          onCancel={leave}
          onDone={(inf) => {
            setInfluences(inf);
            leave();
          }}
        />
      </Screen>
    );
  }

  if (onboarding && needsSignIn) {
    if (returning) return <SignIn returning onBack={() => setReturning(false)} />;
    // After Theo's intro and "make it yours": save it all to an account before the first session.
    if (data.lifeMaps.length > 0) return <SignIn />;
  }

  const retake = !onboarding && params.lifemap === 'retake';
  const firstTime = !data.profile && data.lifeMaps.length === 0 && data.coachThread.length === 0;
  if (tab === 'coach' && firstTime && pendingMap && showInfluences && !retake) {
    return (
      <Screen>
        <InfluencesForm
          initial={data.influences}
          finishLabel="Meet my coach →"
          finishNote="That’s your profile done. Next, a relaxed chat with your coach, at your own pace."
          onCancel={() => setShowInfluences(false)}
          onDone={(inf) => {
            // Saved first, so nothing is lost while they sign in; the first session then starts by itself.
            setInfluences(inf);
            addLifeMap(pendingMap);
            setPendingMap(null);
            setShowInfluences(false);
          }}
        />
      </Screen>
    );
  }
  if (tab === 'coach' && (retake || firstTime)) {
    const latest = data.lifeMaps.at(-1) ?? null;
    return (
      <Screen>
        {onboarding && needsSignIn && !pendingMap && (
          <View style={styles.returning}>
            <Button label="Already have an account? Sign in" kind="secondary" small onPress={() => setReturning(true)} />
          </View>
        )}
        <LifeMapForm
          retake={retake && !!latest}
          initial={retake ? latest : pendingMap}
          previous={retake ? latest : null}
          onCancel={retake ? () => router.setParams({ lifemap: undefined }) : undefined}
          onDone={(map) => {
            if (firstTime && !retake) {
              setPendingMap(map);
              setShowInfluences(true);
              return;
            }
            addLifeMap(map);
            if (retake) router.setParams({ lifemap: undefined });
            send(
              retake && latest ? "I've updated my life map." : "I've filled in my life map.",
              data.profile ? 'chat' : 'onboarding',
              map,
            );
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {thread.length > 0 && <Presence mood={busy ? 'thinking' : draft.trim() ? 'listening' : 'idle'} />}
        {!onboarding && (
          <Row style={styles.header}>
            <Pill label="Coach" selected={tab === 'coach'} onPress={() => setTab('coach')} />
            <Pill label="Today's check-in" selected={tab === 'checkin'} onPress={() => setTab('checkin')} />
            {tab === 'coach' && data.profile && (
              <Pill label="Weekly review" onPress={() => send("Let's do my weekly review.", 'review')} />
            )}
          </Row>
        )}

        <FlatList
          ref={list}
          style={styles.flex}
          data={thread}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={styles.messages}
          ListEmptyComponent={
            <Intro tab={tab} hasProfile={!!data.profile} hasHabits={data.habits.length > 0} onStart={send} />
          }
          renderItem={({ item }) => <Bubble message={item} />}
          ListFooterComponent={
            <>
              {askPulse && (
                <PulseCard
                  key={thread.length}
                  previous={recentPulses(data.pulses)[0] ?? null}
                  onSend={(p) => {
                    addPulse(p);
                    send(pulseAnswer(p), undefined, undefined, undefined, p);
                  }}
                />
              )}
              {choices && <QuickReplies key={thread.length} choices={choices} onSend={(t) => send(t)} />}
              {offerCalendar && (
                <CalendarOffer plan={savedPlan} habits={savedHabits} onDone={() => setCalendarDone(thread.length)} />
              )}
              {busy && (
                <Row style={styles.thinking}>
                  <CoachAvatar size={30} mood="thinking" />
                  <ThemedText type="small" themeColor="textSecondary">
                    Your coach is thinking…
                  </ThemedText>
                </Row>
              )}
              {onboarding && data.profile && !busy && (
                <Card>
                  <PhilosopherGuide message="Well done, friend. Your vision is saved, and your first tiny habits are ready. Shall I show you around your new home?" />
                  <Button label="Show me around →" onPress={() => router.replace(HOME)} />
                </Card>
              )}
              {error && (
                <Card>
                  <ThemedText type="small" style={{ color: theme.danger }}>
                    {error}
                  </ThemedText>
                  {lastIsUser && <Button label="Try again" kind="secondary" small onPress={() => run(thread)} />}
                </Card>
              )}
            </>
          }
        />

        {thread.length > 0 && (
          <View style={styles.composer}>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
              placeholder="Type, or tap 🎙 to talk"
              placeholderTextColor={theme.textSecondary}
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={4000}
            />
            <MicButton disabled={busy} onText={(t) => setDraft((d) => (d.trim() ? `${d.trim()} ${t}` : t))} />
            <Button label="Send" onPress={() => send(draft)} disabled={busy || !draft.trim()} />
          </View>
        )}
        {tab === 'coach' && !onboarding && thread.length > 0 && (
          <Button
            label="New conversation"
            kind="secondary"
            small
            onPress={() =>
              confirm('Start a new conversation?', 'Your Vision Profile and habits are kept.', () => setCoachThread([]))
            }
          />
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Intro({
  tab,
  hasProfile,
  hasHabits,
  onStart,
}: {
  tab: Tab;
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

function Bubble({ message }: { message: ChatMessage }) {
  const theme = useTheme();
  const mine = message.role === 'user';
  const { text: withoutVision, hadProfile } = withoutProfile(messageText(message));
  const { text: withoutPlan, hadPlan } = withoutWeekPlan(withoutVision);
  // Removing blocks can leave runs of blank lines between the coach's sentences.
  const text = withoutPulseRequest(withoutChoices(withoutPlan)).replace(/\n\s*\n\s*\n/g, '\n\n').trim();
  if (!text && !hadProfile && !hadPlan) return null;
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
          ✓ Vision Profile saved — see the Vision tab
        </ThemedText>
      )}
      {hadPlan && (
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          ✓ Week plan saved — see the Week tab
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
function Presence({ mood }: { mood: CoachMood }) {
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
  flex: { flex: 1 },
  returning: { alignItems: 'flex-end' },
  header: { paddingBottom: Spacing.two },
  messages: { gap: Spacing.two, paddingVertical: Spacing.two },
  bubble: {
    maxWidth: '88%',
    borderRadius: Spacing.four - Spacing.one,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  thinking: { paddingVertical: Spacing.two, alignItems: 'center' },
  coachRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two, alignSelf: 'flex-start', maxWidth: '92%' },
  presence: { alignItems: 'center', gap: Spacing.three, paddingBottom: Spacing.two, flexWrap: 'nowrap' },
  introFace: { alignItems: 'center', paddingVertical: Spacing.two },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  input: {
    flex: 1,
    borderRadius: Spacing.four - Spacing.one,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: Spacing.three,
    fontSize: 16,
    maxHeight: 140,
  },
});
