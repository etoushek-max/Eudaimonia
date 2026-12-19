// The coach chat: the Coach tab, and (with `onboarding`) the full-screen first-run flow.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { CalendarOffer } from '@/components/calendar-offer';
import { CoachAvatar } from '@/components/coach-avatar';
import { Bubble, Intro, Presence } from '@/components/coach-parts';
import { InfluencesForm } from '@/components/influences-form';
import { LifeMapForm } from '@/components/life-map';
import { MicButton } from '@/components/mic-button';
import { PhilosopherGuide } from '@/components/philosopher-guide';
import { PulseCard } from '@/components/pulse-card';
import { SetupBar } from '@/components/setup-bar';
import { SignIn } from '@/components/sign-in';
import { QuickReplies } from '@/components/quick-replies';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, confirm, Pill, Row, Screen } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useTheme } from '@/hooks/use-theme';
import { askCoach, type CoachMode } from '@/lib/coach-client';
import { recentDetails } from '@/lib/area-detail';
import { extractChoices } from '@/lib/choices';
import { dateKey } from '@/lib/dates';
import type { Influences } from '@/lib/influences';
import type { LifeMap } from '@/lib/life-map';
import { extractProfile, messageText, withoutProfile } from '@/lib/profile';
import { todaySummary } from '@/lib/progress';
import { hasPulseRequest, pulseAnswer, recentPulses, type Pulse } from '@/lib/pulse';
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
  const {
    data,
    loaded,
    setCoachThread,
    setCheckin,
    saveProfile,
    addLifeMap,
    replaceLatestLifeMap,
    setWeekPlan,
    setInfluences,
    addPulse,
  } = useStore();
  // Onboarding "← Back" after the map is saved (sign-in or first session): revisit an earlier step.
  const [revisit, setRevisit] = useState<'map' | 'influences' | null>(null);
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
  // While typing, the header tucks away so the chat and the text bar get the room.
  const typing = useKeyboardVisible();

  const today = dateKey();
  const thread = tab === 'checkin' ? (data.checkins[today] ?? []) : data.coachThread;
  const saveThread = (messages: ChatMessage[]) =>
    tab === 'checkin' ? setCheckin(today, messages) : setCoachThread(messages);

  const send = async (
    text: string,
    mode?: CoachMode,
    newMap?: LifeMap,
    newInfluences?: Influences,
    newPulse?: Pulse,
  ) => {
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
  }, [thread.length, busy, typing]);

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

  if (onboarding && revisit === 'influences') {
    return (
      <Screen>
        <SetupBar onBack={() => setRevisit('map')} />
        <InfluencesForm
          initial={data.influences}
          finishLabel={needsSignIn ? 'Next →' : 'Back to my coach →'}
          onDone={(inf) => {
            setInfluences(inf);
            setRevisit(null);
          }}
        />
      </Screen>
    );
  }
  if (onboarding && revisit === 'map') {
    return (
      <Screen>
        <SetupBar />
        <LifeMapForm
          initial={data.lifeMaps.at(-1) ?? null}
          onDone={(map) => {
            replaceLatestLifeMap(map);
            setRevisit('influences');
          }}
        />
      </Screen>
    );
  }

  if (onboarding && needsSignIn) {
    if (returning) return <SignIn returning onBack={() => setReturning(false)} />;
    // After Theo's intro and "make it yours": save it all to an account before the first session.
    if (data.lifeMaps.length > 0) return <SignIn onBack={() => setRevisit('influences')} />;
  }

  const retake = !onboarding && params.lifemap === 'retake';
  const firstTime = !data.profile && data.lifeMaps.length === 0 && data.coachThread.length === 0;
  if (tab === 'coach' && firstTime && pendingMap && showInfluences && !retake) {
    return (
      <Screen>
        <SetupBar onBack={() => setShowInfluences(false)} />
        <InfluencesForm
          initial={data.influences}
          finishLabel="Meet my coach →"
          onCancel={onboarding ? undefined : () => setShowInfluences(false)}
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
        {onboarding && (
          <SetupBar
            left={
              needsSignIn && !pendingMap ? (
                <Button
                  label="Already have an account? Sign in"
                  kind="secondary"
                  small
                  onPress={() => setReturning(true)}
                />
              ) : undefined
            }
          />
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
      {/* Screen keeps all of this above the keyboard. */}
      <View style={styles.flex}>
        {onboarding && !typing && <SetupBar onBack={busy ? undefined : () => setRevisit('influences')} />}
        {thread.length > 0 && !typing && <Presence mood={busy ? 'thinking' : draft.trim() ? 'listening' : 'idle'} />}
        {!onboarding && !typing && (
          // One row that scrolls sideways if it doesn't fit, so it never wraps onto the chat.
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.headerScroll}
            contentContainerStyle={styles.header}>
            <Pill label="Coach" selected={tab === 'coach'} onPress={() => setTab('coach')} />
            <Pill label="Today's check-in" selected={tab === 'checkin'} onPress={() => setTab('checkin')} />
            {tab === 'coach' && data.profile && (
              <Pill label="Weekly review" onPress={() => send("Let's do my weekly review.", 'review')} />
            )}
            {tab === 'coach' && thread.length > 0 && (
              <Pill
                label="New conversation"
                onPress={() =>
                  confirm('Start a new conversation?', 'Your Vision Profile and habits are kept.', () =>
                    setCoachThread([]),
                  )
                }
              />
            )}
          </ScrollView>
        )}

        <FlatList
          ref={list}
          style={styles.flex}
          data={thread}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // Open at the latest message, and follow new ones as they arrive.
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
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
                    {onboarding && thread.length <= 1 ? 'Your coach is reviewing your life map…' : 'Your coach is thinking…'}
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

        {/* Always there, even before the first message, so they can just start typing. */}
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
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerScroll: { flexGrow: 0 },
  header: { gap: Spacing.two, paddingBottom: Spacing.two, alignItems: 'center' },
  messages: { gap: Spacing.two, paddingVertical: Spacing.two },
  thinking: { paddingVertical: Spacing.two, alignItems: 'center' },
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
