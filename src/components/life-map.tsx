import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText, TSpan } from 'react-native-svg';

import { ChooseAreas } from '@/components/life-map-areas';
import { MicButton, useVoiceAvailable } from '@/components/mic-button';
import { PhilosopherGuide } from '@/components/philosopher-guide';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Pill, Row, useScrollTo } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  GUIDE_FOCUS,
  GUIDE_RATE_INTRO,
  GUIDE_WHEEL_DONE,
  GUIDE_WHY_MORE,
  guideAsk,
  guideIntro,
  guideReact,
  guideWhy,
} from '@/lib/guide';
import { FOCUS_PICK, isComplete, LIFE_AREAS, orderAreas, wheelLabel, type LifeMap } from '@/lib/life-map';
import type { FormDraft, FormStep } from '@/lib/onboarding-draft';


function point(cx: number, cy: number, r: number, angle: number) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function wedge(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p0 = point(cx, cy, r, a0);
  const p1 = point(cx, cy, r, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y} Z`;
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p0 = point(cx, cy, r, a0);
  const p1 = point(cx, cy, r, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y}`;
}

const LABEL_FONT = 10;
const LINE_HEIGHT = 13;
const FONT = 'system-ui, -apple-system, Roboto, sans-serif';

/** Rough width of a label line in the wheel's font. */
const textWidth = (line: string) => line.length * LABEL_FONT * 0.56;

/**
 * The biggest wheel that leaves room for every full label where it sits: side labels need width,
 * labels above and below need height. Never smaller than 40% of the half-width.
 */
export function wheelRadius(names: string[], size: number): number {
  const c = size / 2;
  let R = c - 30;
  const step = (2 * Math.PI) / Math.max(1, names.length);
  names.forEach((name, i) => {
    const mid = -Math.PI / 2 + (i + 0.5) * step;
    const lines = wheelLabel(name);
    const w = Math.max(...lines.map(textWidth));
    const h = lines.length * LINE_HEIGHT;
    const cos = Math.abs(Math.cos(mid));
    const sin = Math.abs(Math.sin(mid));
    if (cos > 0.3) R = Math.min(R, (c - w - 4) / cos - 8);
    else R = Math.min(R, c - w / 2 - 4);
    if (sin > 0.3) R = Math.min(R, (c - h - 8) / sin - 8);
  });
  return Math.max(c * 0.4, R);
}

/**
 * The life map wheel: one wedge per chosen area, labelled with the area's full name. The colour fills
 * out to where they are now; the soft light beyond it, out to the dotted edge (their full potential),
 * is their room for growth. One colour only: focus areas are marked by a bold label, and change
 * over time lives on Progress (week over week), not on the wheel.
 */
export function LifeMapWheel({
  scores,
  areas,
  focus = [],
  highlight,
  size: sizeProp,
}: {
  scores: Record<string, number | undefined>;
  /** Areas to draw, in order. Defaults to the scored areas. */
  areas?: string[];
  focus?: string[];
  /** The area being rated right now: its whole wedge is outlined. */
  highlight?: string;
  /** Default: the screen's width (less the page margins), so full names fit around it. */
  size?: number;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const size = sizeProp ?? Math.max(260, Math.min(420, width - 32));
  const names = areas ?? orderAreas(Object.keys(scores).filter((k) => scores[k] !== undefined));
  const c = size / 2;
  const R = wheelRadius(names, size);
  if (names.length === 0) {
    return (
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} accessibilityLabel="Your life map wheel, empty">
        <Circle cx={c} cy={c} r={c - 58} fill={theme.sketch} opacity={0.35} stroke={theme.sun} strokeDasharray="2 3" />
        <SvgText x={c} y={c + 4} fontSize={12} fontFamily={FONT} fill={theme.textSecondary} textAnchor="middle">
          Your wheel
        </SvgText>
      </Svg>
    );
  }
  const step = (2 * Math.PI) / names.length;
  const gap = names.length > 1 ? 0.02 : 0;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} accessibilityLabel="Life map wheel">
      {names.map((name, i) => {
        const a0 = -Math.PI / 2 + i * step + gap;
        const a1 = -Math.PI / 2 + (i + 1) * step - gap - (names.length === 1 ? 0.0001 : 0);
        const mid = (a0 + a1) / 2;
        const score = scores[name];
        const lines = wheelLabel(name);
        const cos = Math.cos(mid);
        const sin = Math.sin(mid);
        const label = point(c, c, R + 8, mid);
        const anchor = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle';
        // Labels above the wheel grow upwards, below it downwards, beside it around the middle.
        const top =
          label.y + 4 + (sin < -0.3 ? -(lines.length - 1) * LINE_HEIGHT : sin > 0.3 ? 6 : -((lines.length - 1) * LINE_HEIGHT) / 2);
        const isFocus = focus.includes(name);
        const isHighlight = highlight === name;
        return (
          <G key={name}>
            {/* Room for growth: soft light out to their potential */}
            <Path
              d={wedge(c, c, R, a0, a1)}
              fill={score ? theme.sun : theme.sketch}
              opacity={score ? (isHighlight ? 0.4 : 0.22) : isHighlight ? 0.9 : 0.5}
            />
            {score ? (
              <Path d={wedge(c, c, (R * score) / 10, a0, a1)} fill={theme.accent} />
            ) : null}
            {/* Their full potential (the whole wedge outlined while it's being rated) */}
            {isHighlight ? (
              <Path d={wedge(c, c, R, a0, a1)} stroke={theme.accent} strokeWidth={3} strokeLinejoin="round" fill="none" />
            ) : (
              <Path d={arc(c, c, R, a0, a1)} stroke={theme.sun} strokeWidth={1.5} strokeDasharray="2 3" fill="none" />
            )}
            <SvgText
              y={top}
              fontSize={LABEL_FONT}
              fontFamily={FONT}
              fontWeight={isFocus || isHighlight ? 'bold' : 'normal'}
              fill={isFocus || isHighlight ? theme.text : theme.textSecondary}
              textAnchor={anchor}>
              {lines.map((line, n) => (
                <TSpan key={n} x={label.x} dy={n === 0 ? 0 : LINE_HEIGHT}>
                  {line}
                </TSpan>
              ))}
            </SvgText>
          </G>
        );
      })}
      <Circle cx={c} cy={c} r={R / 2} stroke={theme.background} strokeWidth={1} fill="none" />
    </Svg>
  );
}

/** Onboarding's first step (and retakes), guided by the philosopher: choose areas, rate each against their potential, pick the two that would make the biggest difference, say why. */
export function LifeMapForm({
  initial,
  previous,
  retake,
  draft,
  onDraft,
  onDone,
  onCancel,
}: {
  initial?: LifeMap | null;
  previous?: LifeMap | null;
  retake?: boolean;
  /** Where they left off, if the app closed part-way. */
  draft?: FormDraft | null;
  /** Called as they go, so their progress can be saved. */
  onDraft?: (draft: FormDraft) => void;
  onDone: (map: LifeMap) => void;
  onCancel?: () => void;
}) {
  const theme = useTheme();
  const ours = new Set(LIFE_AREAS.map((a) => a.name));
  const startAreas = initial ? orderAreas(Object.keys(initial.scores)) : [];
  const [step, setStep] = useState<FormStep>(draft?.step ?? 'choose');
  const [areas, setAreas] = useState<string[]>(draft?.areas ?? startAreas);
  // Their own areas stay listed (to re-select) even when unticked.
  const [custom, setCustom] = useState<string[]>(draft?.custom ?? startAreas.filter((a) => !ours.has(a)));
  const [scores, setScores] = useState<Record<string, number | undefined>>(
    draft?.scores ?? (initial?.scale === 'potential' ? initial.scores : {}),
  );
  const [index, setIndex] = useState(draft?.index ?? 0);
  const [focus, setFocus] = useState<string[]>(draft?.focus ?? initial?.focus ?? []);
  const [whyNow, setWhyNow] = useState(draft?.whyNow ?? (retake ? '' : (initial?.whyNow ?? '')));
  const [nudged, setNudged] = useState(false);
  const [said, setSaid] = useState(() =>
    draft?.step === 'rate'
      ? guideAsk(orderAreas(draft.areas)[draft.index])
      : draft?.step === 'focus'
        ? GUIDE_FOCUS
        : draft?.step === 'why'
          ? guideWhy(!!retake)
          : guideIntro(!!retake),
  );
  const voice = useVoiceAvailable();
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True while a rating is about to move them on by itself (so no "Next area" button is needed).
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => () => {
    if (advance.current) clearTimeout(advance.current);
  }, []);

  // Each new step starts at Theo's speech bubble (the first one starts at the top of the screen).
  const guide = useRef<ComponentRef<typeof View>>(null);
  const scrollTo = useScrollTo();
  const shownStep = useRef<FormStep>('choose');
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    const t = setTimeout(() => scrollTo(guide.current), 80);
    return () => clearTimeout(t);
  }, [step, scrollTo]);

  // Report progress as they go, so it can be picked up again if the app closes.
  const report = useRef(onDraft);
  useEffect(() => {
    report.current = onDraft;
  });
  useEffect(() => {
    const rated = Object.fromEntries(Object.entries(scores).filter((e): e is [string, number] => e[1] !== undefined));
    report.current?.({ step, areas, custom, scores: rated, index, focus, whyNow });
  }, [step, areas, custom, scores, index, focus, whyNow]);

  const ordered = orderAreas(areas);
  const current = ordered[index];
  const allRated = isComplete(ordered, scores);

  const goTo = (s: FormStep) => {
    setStep(s);
    if (s === 'rate') {
      setIndex(0);
      setSaid(`${GUIDE_RATE_INTRO}\n\n${guideAsk(ordered[0])}`);
    } else if (s === 'focus') {
      setFocus((f) => f.filter((x) => ordered.includes(x)).slice(0, FOCUS_PICK));
      setSaid(GUIDE_FOCUS);
    } else if (s === 'why') {
      setSaid(guideWhy(!!retake));
    }
  };

  const rate = (n: number) => {
    setScores((s) => ({ ...s, [current]: n }));
    const next = index + 1;
    if (advance.current) clearTimeout(advance.current);
    if (next < ordered.length) {
      setSaid(guideReact(n));
      setAdvancing(true);
      advance.current = setTimeout(() => {
        setAdvancing(false);
        setIndex(next);
        setSaid(guideAsk(ordered[next]));
      }, 1100);
    } else {
      setSaid(`${guideReact(n)} ${GUIDE_WHEEL_DONE}`);
    }
  };

  // Two areas: the ones that would make the biggest difference. A third tap swaps out the oldest pick.
  const toggleFocus = (name: string) =>
    setFocus((f) => (f.includes(name) ? f.filter((x) => x !== name) : [...f, name].slice(-FOCUS_PICK)));

  const finish = () => {
    const chosenCustom = ordered.filter((a) => !ours.has(a));
    onDone({
      scores: Object.fromEntries(ordered.map((a) => [a, scores[a]!])),
      scale: 'potential',
      ...(chosenCustom.length ? { custom: chosenCustom } : {}),
      focus: focus.filter((f) => ordered.includes(f)),
      whyNow: whyNow.trim(),
      takenAt: new Date().toISOString(),
    });
  };

  const scored = Object.fromEntries(ordered.map((a) => [a, scores[a]]));

  return (
    <View style={styles.wrap}>
      <ThemedText type="subtitle">{retake ? 'Update your life map' : 'Your life map'}</ThemedText>
      <View ref={guide} collapsable={false}>
        <PhilosopherGuide message={said} />
      </View>

      {(ordered.length > 0 || step === 'choose') && (
        <View style={styles.wheel}>
          <LifeMapWheel
            size={step === 'choose' ? 200 : undefined}
            scores={step === 'choose' ? {} : scored}
            areas={ordered}
            focus={step === 'focus' || step === 'why' ? focus : []}
            highlight={step === 'rate' ? current : undefined}
          />
          {step !== 'choose' && <Legend />}
        </View>
      )}
      {previous && retake && step === 'rate' && typeof previous.scores[current] === 'number' && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          Last time: {current} {previous.scores[current]}/10
        </ThemedText>
      )}

      {step === 'choose' && (
        <ChooseAreas
          areas={areas}
          custom={custom}
          onChange={setAreas}
          onCustomChange={setCustom}
          onSay={setSaid}
          onNext={() => goTo('rate')}
        />
      )}

      {step === 'rate' && current && (
        <>
          <Card>
            <Row style={styles.between}>
              <ThemedText type="smallBold">{current}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {index + 1} of {ordered.length}
              </ThemedText>
            </Row>
            {LIFE_AREAS.find((a) => a.name === current) && (
              <ThemedText type="small" themeColor="textSecondary">
                {LIFE_AREAS.find((a) => a.name === current)!.hint}
              </ThemedText>
            )}
            <RatingScale
              label={current}
              ends={['Far from it', 'My full potential']}
              value={scores[current]}
              onChange={rate}
            />
          </Card>
          <Row>
            <Button
              label="Back"
              kind="secondary"
              onPress={() => {
                if (advance.current) clearTimeout(advance.current);
                setAdvancing(false);
                if (index === 0) {
                  setStep('choose');
                  setSaid('Change anything you like.');
                } else {
                  setIndex(index - 1);
                  setSaid(guideAsk(ordered[index - 1]));
                }
              }}
            />
            {/* Tapping a number moves on by itself; "Next area" only shows on an area they came back to
                and already rated, to keep that score and skip ahead. The last area waits for "Next". */}
            {index === ordered.length - 1 ? (
              <Button label="Next" disabled={!allRated} onPress={() => goTo('focus')} />
            ) : scores[current] && !advancing ? (
              <Button
                label="Next area"
                onPress={() => {
                  if (advance.current) clearTimeout(advance.current);
                  setIndex(index + 1);
                  setSaid(guideAsk(ordered[index + 1]));
                }}
              />
            ) : null}
          </Row>
        </>
      )}

      {step === 'focus' && (
        <>
          <Row style={styles.chips}>
            {ordered.map((name) => (
              <Pill
                key={name}
                label={`${name} · ${10 - (scores[name] ?? 10)} to grow`}
                selected={focus.includes(name)}
                onPress={() => toggleFocus(name)}
              />
            ))}
          </Row>
          <Row>
            <Button label="Back" kind="secondary" onPress={() => goTo('rate')} />
            <Button
              label={focus.length < FOCUS_PICK && ordered.length > 1 ? `Pick ${FOCUS_PICK - focus.length} more` : 'Next'}
              disabled={focus.length < Math.min(FOCUS_PICK, ordered.length)}
              onPress={() => goTo('why')}
            />
          </Row>
        </>
      )}

      {step === 'why' && (
        <>
          {retake && previous?.whyNow.trim() ? (
            <ThemedText type="small" themeColor="textSecondary">
              Last time you said: “{previous.whyNow.trim()}”
            </ThemedText>
          ) : null}
          <View style={styles.answer}>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
              placeholder={
                retake
                  ? 'Type, or tap 🎙 to talk'
                  : voice
                    ? 'Take your time. Type, or tap 🎙 and just talk it through.'
                    : 'Take your time. Type, or tap the microphone on your keyboard and just talk it through.'
              }
              placeholderTextColor={theme.textSecondary}
              value={whyNow}
              onChangeText={setWhyNow}
              multiline
              maxLength={1000}
            />
            <MicButton onText={(t) => setWhyNow((w) => (w.trim() ? `${w.trim()} ${t}` : t))} />
          </View>
          <Row>
            <Button label="Back" kind="secondary" onPress={() => goTo('focus')} />
            <Button
              label={retake ? 'Save and talk to my coach' : 'Next'}
              onPress={() => {
                // First time only: if they wrote very little, invite them once to say more.
                if (!retake && !nudged && whyNow.trim().length < 80) {
                  setNudged(true);
                  setSaid(GUIDE_WHY_MORE);
                  return;
                }
                finish();
              }}
            />
          </Row>
        </>
      )}

      {onCancel && <Button label="Cancel" kind="secondary" small onPress={onCancel} />}
    </View>
  );
}

function Legend() {
  const theme = useTheme();
  return (
    <Row style={styles.legend}>
      <View style={[styles.swatch, { backgroundColor: theme.accent }]} />
      <ThemedText type="small" themeColor="textSecondary">
        Where you are
      </ThemedText>
      <View style={[styles.swatch, { backgroundColor: theme.sun, opacity: 0.35 }]} />
      <ThemedText type="small" themeColor="textSecondary">
        Room for growth
      </ThemedText>
    </Row>
  );
}

/** A row of 1–10 taps; the dots up to the chosen value are outlined. */
export function RatingScale({
  label,
  ends,
  value,
  onChange,
}: {
  label: string;
  /** What 1 and 10 mean, shown under the row. */
  ends?: readonly [string, string];
  value: number | undefined;
  onChange: (n: number) => void;
}) {
  const theme = useTheme();
  const row = (
    <View style={styles.scale}>
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
        const on = value === n;
        return (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${n} out of 10`}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(n)}
            style={[
              styles.dot,
              {
                backgroundColor: on ? theme.accent : theme.backgroundElement,
                borderColor: (value ?? 0) >= n ? theme.accent : theme.backgroundSelected,
              },
            ]}>
            <ThemedText type="small" style={on ? { color: theme.onAccent } : undefined}>
              {n}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
  if (!ends) return row;
  return (
    <View style={styles.scaleWrap}>
      {row}
      <Row style={styles.between}>
        <ThemedText type="small" themeColor="textSecondary">
          1 = {ends[0]}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          10 = {ends[1]}
        </ThemedText>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  wheel: { alignItems: 'center' },
  center: { textAlign: 'center' },
  between: {
    justifyContent: 'space-between',
    flexWrap: 'nowrap',
    gap: Spacing.two,
  },
  legend: { justifyContent: 'center', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  scaleWrap: { gap: Spacing.one },
  scale: { flexDirection: 'row', gap: 4 },
  dot: {
    flex: 1,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexWrap: 'wrap', gap: Spacing.two },
  answer: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  input: {
    flex: 1,
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: Spacing.three,
    fontSize: 16,
    minHeight: 100,
  },
});
