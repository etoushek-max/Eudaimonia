// Theo's home (the first tab): one ongoing conversation with the coach, today's list on top, and a
// daily check-in he opens himself. With `onboarding`: the full-screen first-run flow.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, type ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { CalendarOffer } from '@/components/calendar-offer';
import { CoachAvatar } from '@/components/coach-avatar';
import { Bubble, Intro, Presence } from '@/components/coach-parts';
import { AreaDetailForm } from '@/components/area-detail-form';
import { InfluencesForm } from '@/components/influences-form';
import { LifeMapForm } from '@/components/life-map';
import { MicButton } from '@/components/mic-button';
import { PhilosopherGuide } from '@/components/philosopher-guide';
import { PulseCard } from '@/components/pulse-card';
import { RerateCard } from '@/components/rerate-card';
import { SetupBar } from '@/components/setup-bar';
import { SignIn } from '@/components/sign-in';
import { StartingSteps } from '@/components/starting-steps';
import { QuickReplies } from '@/components/quick-replies';
import { ThemedText } from '@/components/themed-text';
import { TodayStrip } from '@/components/today-strip';
import { Button, Card, Row, Screen } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useTheme } from '@/hooks/use-theme';
import { askCoach, type CoachMode } from '@/lib/coach-client';
import { applyRerate, AREA_PARTS, extractRerate, latestDetails, recentDetails, rerateAnswer } from '@/lib/area-detail';
import { extractChoices } from '@/lib/choices';
import {
  dailyOpener,
  extractCommitments,
  extractHabitLog,
  extractPlanDone,
  newCommitments,
  recentWindow,
  REMIND_ME,
  WEEK_ANSWERS,
} from '@/lib/daily';
import { dateKey } from '@/lib/dates';
import { followThroughSummary } from '@/lib/discipline';
import type { AreaDetail } from '@/lib/area-detail';
import type { Influences } from '@/lib/influences';
import type { LifeMap } from '@/lib/life-map';
import type { FormDraft } from '@/lib/onboarding-draft';
import { extractProfile, messageText, withoutProfile } from '@/lib/profile';
import { todaySummary } from '@/lib/progress';
import { hasPulseRequest, pulseAnswer, recentPulses, type Pulse } from '@/lib/pulse';
import type { ChatMessage } from '@/lib/types';
import { extractWeekPlan, weekSummary, withoutWeekPlan } from '@/lib/week';
import { HOME } from '@/lib/routes';
import { startingSteps, stepPrompt } from '@/lib/starting-steps';
import { useAuth } from '@/state/auth';
import { clearOnboardingDraft, loadOnboardingDraft, saveOnboardingDraft } from '@/state/onboarding-draft';
import { useReminders } from '@/state/reminders';
import { useStore } from '@/state/store';

// The day Theo last opened a check-in, on this device (so he greets once a day, not on every visit).
const OPENER_KEY = 'eudaimonia:opener-day';
/** Room for the line that introduces a question card, above the card. */
const CARD_LEAD = 100;

export function CoachScreen({ onboarding = false }: { onboarding?: boolean }) {
  const params = useLocalSearchParams<{
    start?: string;
    /** With start=improve: the life-map area to grow (from its Progress page). */
    area?: string;
    lifemap?: string;
    influences?: string;
    /** With start=regroup: the habit the accountability partner saw slipping. */
    habit?: string;
    /** With start=step (and area): the part of a focus area to start on ("Where to start"). */
    part?: string;
  }>();
  const {
    data,
    loaded,
    setCoachThread,
    setStatus,
    saveProfile,
    addLifeMap,
    replaceLatestLifeMap,
    setWeekPlan,
    setInfluences,
    addPulse,
    addPlanItem,
    togglePlanItem,
    addAreaDetail,
    markLookBack,
  } = useStore();
  const { markTalked, enable: enableReminders } = useReminders();
  // Onboarding "← Back" after the map is saved (sign-in or first session): revisit an earlier step.
  const [revisit, setRevisit] = useState<'map' | 'influences' | null>(null);
  // First-time onboarding: life map first, then "Make it yours", then the first session.
  const [pendingMap, setPendingMap] = useState<LifeMap | null>(null);
  const [showInfluences, setShowInfluences] = useState(false);
  // Right after picking focus areas: zoom into each in turn (first time and retakes), then "Where to start".
  const [zoomQueue, setZoomQueue] = useState<string[] | null>(null);
  const [showStart, setShowStart] = useState(false);
  // A retake's message to Theo waits until its zoom-ins are done, so he sees the new parts.
  const [retakeMap, setRetakeMap] = useState<LifeMap | null>(null);
  // First-time onboarding is saved as they go, so leaving the app brings them back to the same place.
  const [formDraft, setFormDraft] = useState<FormDraft | null>(null);
  const [draftReady, setDraftReady] = useState(!onboarding);
  // "Already have an account? Sign in" at the very start of onboarding.
  const [returning, setReturning] = useState(false);
  const auth = useAuth();
  const needsSignIn = auth.enabled && !auth.session;
  const autoStarted = useRef(false);
  const theme = useTheme();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [calendarDone, setCalendarDone] = useState(-1);
  const list = useRef<FlatList<ChatMessage>>(null);
  // While typing, the header tucks away so the chat and the text bar get the room.
  const typing = useKeyboardVisible();

  const today = dateKey();
  const thread = data.coachThread;
  const saveThread = setCoachThread;

  const firstTime = !data.profile && data.lifeMaps.length === 0 && data.coachThread.length === 0;
  useEffect(() => {
    if (!onboarding) return;
    loadOnboardingDraft().then((d) => {
      if (d) {
        setFormDraft(d.form);
        setPendingMap(d.map);
        if (d.stage === 'zoom') setZoomQueue(d.zoomQueue);
        setShowStart(d.stage === 'start');
        setShowInfluences(d.stage === 'influences');
      }
      setDraftReady(true);
    });
  }, [onboarding]);
  useEffect(() => {
    if (!onboarding || !loaded || !draftReady) return;
    if (!firstTime) {
      clearOnboardingDraft(); // The map is saved for good now.
      return;
    }
    const stage = !pendingMap
      ? 'form'
      : zoomQueue?.length
        ? 'zoom'
        : showStart
          ? 'start'
          : showInfluences
            ? 'influences'
            : 'form';
    if (formDraft || pendingMap) {
      saveOnboardingDraft({ form: formDraft, map: pendingMap, zoomQueue: zoomQueue ?? [], stage });
    }
  }, [onboarding, loaded, draftReady, firstTime, formDraft, pendingMap, zoomQueue, showStart, showInfluences]);

  // Once a day, when they open the app, Theo starts the check-in himself.
  const hasProfile = !!data.profile;
  useFocusEffect(
    useCallback(() => {
      if (onboarding || !loaded || !hasProfile || busy) return;
      let cancelled = false;
      AsyncStorage.getItem(OPENER_KEY).then((day) => {
        if (cancelled || day === today) return;
        AsyncStorage.setItem(OPENER_KEY, today).catch(() => {});
        const opener = dailyOpener({
          habits: data.habits,
          log: data.log,
          plan: data.plan,
          profileUpdatedAt: data.profileUpdatedAt,
          lookBackAt: data.lookBackAt,
          startedAt: data.lifeMaps[0]?.takenAt ?? null,
        });
        setCoachThread([...data.coachThread, { role: 'assistant', content: opener }]);
      });
      return () => {
        cancelled = true;
      };
      // Runs on focus; the data it reads is the latest at that moment.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [onboarding, loaded, hasProfile, today]),
  );

  const send = async (
    text: string,
    mode?: CoachMode,
    newMap?: LifeMap,
    newInfluences?: Influences,
    newPulse?: Pulse,
    newDetails?: AreaDetail[],
  ) => {
    const content = text.trim();
    if (!content || busy) return;
    const messages: ChatMessage[] = [...thread, { role: 'user', content }];
    markTalked();
    // "Yes, remind me" (Theo's offer after a missed goal): reminders on, with a nudge before each habit.
    if (content === REMIND_ME) enableReminders({ habitNudges: true }).catch(() => undefined);
    // Answering the weekly "How did it go?" starts the next week's timer ("Not today" asks again tomorrow).
    if (WEEK_ANSWERS.includes(content) && content !== WEEK_ANSWERS.at(-1)) markLookBack();
    await run(messages, mode, newMap, newInfluences, newPulse, newDetails);
  };

  const run = async (
    messages: ChatMessage[],
    mode?: CoachMode,
    newMap?: LifeMap,
    newInfluences?: Influences,
    newPulse?: Pulse,
    newDetails?: AreaDetail[],
  ) => {
    // A map saved this moment isn't in `data` yet, so it's passed in directly.
    const maps = newMap ? [...data.lifeMaps, newMap] : data.lifeMaps;
    setDraft('');
    setError(null);
    saveThread(messages);
    setBusy(true);
    try {
      const reply = await askCoach({
        mode: mode ?? (data.profile ? 'chat' : 'onboarding'),
        // One long conversation: the coach sees the recent end; the Vision Profile holds the rest.
        messages: recentWindow(messages),
        profile: data.profile,
        habitLog: todaySummary(data.habits, data.log),
        weekPlan: weekSummary(data.plan, data.habits, data.log),
        followThrough: followThroughSummary(data),
        lifeMap: maps.at(-1) ?? null,
        previousLifeMap: maps.at(-2) ?? null,
        influences: newInfluences ?? data.influences,
        // Breakdowns saved this moment (a re-rate) aren't in `data` yet either.
        areaDetails: recentDetails(newDetails ? [...data.areaDetails, ...newDetails] : data.areaDetails),
        // A pulse sent this moment isn't in `data` yet, so it's passed in directly.
        pulses: recentPulses(newPulse ? [...data.pulses, newPulse] : data.pulses),
      });
      saveThread([...messages, { role: 'assistant', content: reply.content }]);
      const profile = extractProfile(reply.text);
      if (profile) saveProfile(profile);
      const plan = extractWeekPlan(reply.text);
      if (plan?.length) setWeekPlan(plan);
      // "Did my walk": the coach ticks habits off for them.
      for (const { id, status } of extractHabitLog(reply.text, data.habits)) setStatus(id, status);
      for (const id of extractPlanDone(reply.text, data.plan, data.habits)) togglePlanItem(id);
      // "I'll call Mum tomorrow": saved to their week, so reminders can follow up.
      for (const item of newCommitments(extractCommitments(reply.text), data.plan)) addPlanItem(item);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  // Deep links: ?start=plan (Me, calendar), ?start=improve&area=Body (an area's Progress page), ?start=review,
  // ?start=regroup&habit=<id> (the accountability partner's nudge after repeated misses),
  // ?start=step&area=Body&part=Sleep ("Where to start")
  useEffect(() => {
    if (params.start === 'improve' && !busy) {
      // The area comes from the URL: only one on their life map is sent to the coach.
      const area = params.area && typeof data.lifeMaps.at(-1)?.scores[params.area] === 'number' ? params.area : null;
      router.setParams({ start: undefined, area: undefined });
      if (area) send(`How can I improve my ${area}?`);
    } else if (params.start === 'step' && !busy) {
      // "Where to start": only a step from their own focus areas and ratings is sent.
      const step = startingSteps(data.lifeMaps.at(-1), data.areaDetails)
        .flatMap((a) => a.steps)
        .find((x) => x.area === params.area && x.part === params.part);
      router.setParams({ start: undefined, area: undefined, part: undefined });
      if (step) send(stepPrompt(step));
    } else if (params.start === 'regroup' && !busy) {
      // From the accountability partner's Regroup nudge: only a habit they actually have is named.
      const habit = data.habits.find((h) => h.id === params.habit);
      router.setParams({ start: undefined, habit: undefined });
      send(habit ? `${habit.name} keeps slipping. Can we regroup on it?` : "Something keeps slipping. Can we regroup?");
    } else if ((params.start === 'review' || params.start === 'plan') && !busy) {
      const start = params.start;
      router.setParams({ start: undefined });
      if (start === 'review') {
        // A check-in they started themselves counts as this week's.
        markLookBack();
        send("Let's do my weekly review.", 'review');
      }
      else send("Let's plan my week.", 'plan');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.start]);

  // Follow the newest message. The scroll view's own scrollToEnd is exact; the list's estimates its
  // row heights and can stop short of the end. A card of questions (pulse, re-rate) is taller than the
  // screen, so it opens at its first question instead, once.
  const contentHeight = useRef(0);
  const cardHeight = useRef(0);
  const cardShown = useRef(false);
  const follow = useCallback((animated: boolean) => {
    const scroller = list.current?.getNativeScrollRef() as unknown as ComponentRef<typeof ScrollView> | null;
    if (!scroller) return;
    if (!cardHeight.current) scroller.scrollToEnd({ animated });
    else if (!cardShown.current) {
      scroller.scrollTo({ y: Math.max(0, contentHeight.current - cardHeight.current - CARD_LEAD), animated: false });
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => follow(true), 50);
    return () => clearTimeout(t);
  }, [thread.length, busy, typing, follow]);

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
  // "Where are these parts now?" in the weekly check-in.
  const rerate = lastText && !askPulse ? extractRerate(lastText, data.areaDetails) : [];
  const choices = lastText && !askPulse && !rerate.length ? extractChoices(lastText) : null;
  const questionCard = askPulse || rerate.length > 0;
  useEffect(() => {
    cardShown.current = false;
    if (!questionCard) {
      cardHeight.current = 0;
      return;
    }
    // Once it has settled, leave the scrolling to them.
    const t = setTimeout(() => {
      cardShown.current = true;
    }, 600);
    return () => clearTimeout(t);
  }, [questionCard, thread.length]);
  // The coach just saved a plan or habits: offer to put them in the calendar (once per reply).
  const savedPlan = !!lastText && withoutWeekPlan(lastText).hadPlan;
  const savedHabits = !!lastText && withoutProfile(lastText).hadProfile && data.habits.length > 0;
  const offerCalendar = (savedPlan || savedHabits) && calendarDone !== thread.length;
  if (!loaded || !draftReady) return <Screen scroll={false}>{null}</Screen>;

  // Each screen below has its own key, so moving on always starts at the top of the new one.
  // Onboarding starts visually with the life map, not a blank chat. ?lifemap=retake re-measures it.
  if (!onboarding && params.influences === 'edit') {
    const leave = () => {
      router.setParams({ influences: undefined });
      // Back to where they came from: Settings after setup, the Setup tab during it.
      router.navigate(data.profile ? '/settings' : HOME);
    };
    return (
      <Screen key="influences-edit">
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
      <Screen key="influences-revisit">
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
      <Screen key="map-revisit">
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

  // After the focus areas: zoom into each, one at a time (they can skip one), then see where to start.
  const zoomArea = zoomQueue?.[0];
  if (zoomArea && (pendingMap || retakeMap)) {
    const map = pendingMap ?? retakeMap!;
    const next = () => {
      const rest = zoomQueue!.slice(1);
      setZoomQueue(rest);
      if (rest.length === 0) setShowStart(true);
    };
    return (
      <Screen key={`zoom-${zoomArea}`}>
        {onboarding && <SetupBar />}
        <PhilosopherGuide
          message={`Let's zoom in on ${zoomArea}${
            zoomQueue!.length > 1 ? `, then ${zoomQueue!.slice(1).join(' and ')}` : ''
          }. Rate each part, so we know exactly where to start.`}
        />
        <AreaDetailForm
          key={zoomArea}
          area={zoomArea}
          overall={map.scores[zoomArea]}
          previous={latestDetails(data.areaDetails).get(zoomArea) ?? null}
          onCancel={next}
          onDone={(detail) => {
            addAreaDetail(detail);
            next();
          }}
        />
      </Screen>
    );
  }
  if (showStart && (pendingMap || retakeMap)) {
    const map = pendingMap ?? retakeMap!;
    const done = () => {
      setShowStart(false);
      setZoomQueue(null);
      if (pendingMap) setShowInfluences(true);
      else {
        setRetakeMap(null);
        send("I've updated my life map.", 'chat');
      }
    };
    return (
      <Screen key="start">
        {onboarding && <SetupBar />}
        <PhilosopherGuide
          message={
            startingSteps(map, data.areaDetails).some((a) => a.steps.length)
              ? 'Here is where you could start. Small steps, in the parts with the most room to grow. We will pick together.'
              : 'Thank you. That gives us a clear picture to work from.'
          }
        />
        <StartingSteps map={map} details={data.areaDetails} onStep={null} title="Where you could start" />
        <Button label={pendingMap ? 'Next: make it yours →' : 'Talk it through with Theo →'} onPress={done} />
      </Screen>
    );
  }
  if (firstTime && pendingMap && showInfluences && !retake) {
    return (
      <Screen key="influences">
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
  if (retake || firstTime) {
    const latest = data.lifeMaps.at(-1) ?? null;
    return (
      <Screen key="map">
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
          draft={onboarding && !pendingMap ? formDraft : null}
          onDraft={onboarding ? setFormDraft : undefined}
          onCancel={retake ? () => router.setParams({ lifemap: undefined }) : undefined}
          onDone={(map) => {
            const toZoom = map.focus.filter((a) => a in AREA_PARTS);
            if (firstTime && !retake) {
              setPendingMap(map);
              if (toZoom.length) setZoomQueue(toZoom);
              else setShowInfluences(true);
              return;
            }
            addLifeMap(map);
            if (retake) router.setParams({ lifemap: undefined });
            if (retake && toZoom.length) {
              setRetakeMap(map);
              setZoomQueue(toZoom);
              return;
            }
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
    <Screen key="chat" scroll={false}>
      {/* Screen keeps all of this above the keyboard. */}
      <View style={styles.flex}>
        {onboarding && !typing && <SetupBar onBack={busy ? undefined : () => setRevisit('influences')} />}
        {/* During onboarding Theo's face sits on top; on the home tab it's on each message, to save room. */}
        {onboarding && thread.length > 0 && !typing && (
          <Presence mood={busy ? 'thinking' : draft.trim() ? 'listening' : 'idle'} />
        )}
        {!onboarding && !typing && <TodayStrip />}

        <FlatList
          ref={list}
          style={styles.flex}
          data={thread}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // Open at the latest message, and follow new ones as they arrive.
          onContentSizeChange={(_w, h) => {
            contentHeight.current = h;
            follow(false);
          }}
          ListEmptyComponent={
            <Intro tab="coach" hasProfile={!!data.profile} hasHabits={data.habits.length > 0} onStart={send} />
          }
          renderItem={({ item }) => <Bubble message={item} />}
          ListFooterComponent={
            <>
              {questionCard && (
                <View
                  onLayout={(e) => {
                    cardHeight.current = e.nativeEvent.layout.height;
                    follow(false);
                  }}>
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
                  {rerate.length > 0 && (
                    <RerateCard
                      key={thread.length}
                      items={rerate}
                      onSend={(scores) => {
                        const fresh = applyRerate(
                          data.areaDetails,
                          rerate.flatMap((i) => (scores[`${i.area}|${i.part}`] ? [{ area: i.area, part: i.part, score: scores[`${i.area}|${i.part}`] }] : [])),
                        );
                        fresh.forEach(addAreaDetail);
                        send(rerateAnswer(rerate, scores), undefined, undefined, undefined, undefined, fresh);
                      }}
                    />
                  )}
                </View>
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
