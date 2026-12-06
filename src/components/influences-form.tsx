import { Image } from 'expo-image';
import { useState } from 'react';
import { Animated, Linking, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { INFLUENCE_PHOTOS, monogram } from '@/components/influence-photos';
import { OwnInfluences } from '@/components/own-influences';
import { ThemedText } from '@/components/themed-text';
import { Button, Pill, Row } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  INFLUENCES,
  styleSummary,
  suggestTone,
  type Influence,
  type Influences,
  type OwnInfluence,
  type Rating,
  type Tone,
} from '@/lib/influences';

const SWIPE = 90;
const TONE_LABELS: Record<Tone, string> = { gentle: 'Gentle', balanced: 'Balanced', direct: 'Straight-talking' };
const APPROACH_LABELS: Record<Influence['approach'], string> = {
  practical: 'Practical',
  science: 'Science',
  spiritual: 'Spiritual',
  philosophical: 'Philosophy',
};

/** "Make it yours": swipe right on people and ideas you love, left on ones that aren't for you, up if you don't know them. */
export function InfluencesForm({
  initial,
  finishLabel,
  finishNote,
  onDone,
  onCancel,
}: {
  initial?: Influences | null;
  finishLabel: string;
  /** One line above the finish button saying what happens next. */
  finishNote?: string;
  onDone: (influences: Influences) => void;
  onCancel?: () => void;
}) {
  const theme = useTheme();
  // Card position and ratings change together, so one state update handles a swipe.
  const [progress, setProgress] = useState(() => ({
    index: initial ? INFLUENCES.length : 0,
    ratings: initial?.ratings ?? ({} as Record<string, Rating>),
  }));
  const { index, ratings } = progress;
  const [own, setOwn] = useState<OwnInfluence[]>(initial?.own ?? []);
  // Free text saved before "own" existed: kept until they remove it.
  const [others, setOthers] = useState(initial?.others ?? '');
  const [tone, setTone] = useState<Tone | null>(initial?.tone ?? null);

  // Created once: the swipe animation and the gesture handler only use stable values.
  const [{ pan, rate, responder }] = useState(() => {
    const pan = new Animated.ValueXY();
    const rate = (r: Rating) => {
      const out = r === 'love' ? { x: 500, y: 0 } : r === 'no' ? { x: -500, y: 0 } : { x: 0, y: -600 };
      Animated.timing(pan, { toValue: out, duration: 180, useNativeDriver: false }).start(() => {
        pan.setValue({ x: 0, y: 0 });
        setProgress((p) => {
          const card = INFLUENCES[p.index];
          if (!card) return p;
          return { index: p.index + 1, ratings: { ...p.ratings, [card.id]: r } };
        });
      });
    };
    const responder = PanResponder.create({
      // The card has nothing to tap, so it takes the gesture from the first touch (needed for mouse drags on web).
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        if (g.dx > SWIPE) rate('love');
        else if (g.dx < -SWIPE) rate('no');
        else if (g.dy < -SWIPE) rate('unknown');
        else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
      },
    });
    return { pan, rate, responder };
  });
  const card = INFLUENCES[index];
  const photo = card ? INFLUENCE_PHOTOS[card.id] : undefined;

  const back = () => setProgress((p) => ({ ...p, index: Math.max(0, p.index - 1) }));

  // After the cards: anyone else, and the coaching tone (suggested from the swipes).
  if (!card) {
    const suggested = suggestTone(ratings);
    const chosen = tone ?? suggested;
    const loved = INFLUENCES.filter((i) => ratings[i.id] === 'love');
    return (
      <View style={styles.wrap}>
        <ThemedText type="subtitle">Make it yours</ThemedText>
        {loved.length > 0 && (
          <View style={styles.chips}>
            {loved.map((i) => (
              <View key={i.id} style={[styles.chip, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small">
                  {i.symbol} {i.name}
                </ThemedText>
              </View>
            ))}
          </View>
        )}
        <ThemedText themeColor="textSecondary">{styleSummary(ratings)}</ThemedText>

        <OwnInfluences
          own={own}
          onChange={setOwn}
          lovedCardIds={loved.map((i) => i.id)}
          onLoveCard={(c) => setProgress((p) => ({ ...p, ratings: { ...p.ratings, [c.id]: 'love' } }))}
        />
        {others.trim() ? (
          <Row style={styles.legacy}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
              You also wrote: {others}
            </ThemedText>
            <Button label="Remove" kind="secondary" small onPress={() => setOthers('')} />
          </Row>
        ) : null}

        <ThemedText type="smallBold">How should your coach talk to you?</ThemedText>
        <Row>
          {(Object.keys(TONE_LABELS) as Tone[]).map((t) => (
            <Pill
              key={t}
              label={`${TONE_LABELS[t]}${t === suggested ? ' (suggested)' : ''}`}
              selected={t === chosen}
              onPress={() => setTone(t)}
            />
          ))}
        </Row>

        {/* Set apart from the choices above, so the way forward is obvious. */}
        <View style={[styles.footer, { borderTopColor: theme.border }]}>
          {finishNote ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              {finishNote}
            </ThemedText>
          ) : null}
          <Button
            label={finishLabel}
            onPress={() =>
              onDone({ ratings, own, others: others.trim(), tone: chosen, takenAt: new Date().toISOString() })
            }
          />
          <Row style={styles.footerLinks}>
            <Button label="← Back to the cards" kind="secondary" small onPress={back} />
            {onCancel && <Button label="Cancel" kind="secondary" small onPress={onCancel} />}
          </Row>
        </View>
      </View>
    );
  }

  const rotate = pan.x.interpolate({ inputRange: [-200, 0, 200], outputRange: ['-12deg', '0deg', '12deg'] });
  const loveHint = pan.x.interpolate({ inputRange: [0, SWIPE], outputRange: [0, 1], extrapolate: 'clamp' });
  const noHint = pan.x.interpolate({ inputRange: [-SWIPE, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View style={styles.wrap}>
      <ThemedText type="subtitle">Make it yours</ThemedText>
      <ThemedText themeColor="textSecondary">
        Who do you already learn from? Swipe right if you love them, left if they’re not for you, up if you don’t know
        them. Your coach will speak your language.
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {index + 1} of {INFLUENCES.length}
      </ThemedText>

      <Animated.View
        {...responder.panHandlers}
        style={[
          styles.card,
          { backgroundColor: theme.backgroundElement, borderColor: card.colour },
          { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] },
        ]}>
        {photo ? (
          <Image
            source={photo.source}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={{ top: '12%', left: '50%' }}
            accessibilityLabel={`Portrait: ${card.name}`}
            draggable={false}
          />
        ) : (
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.monogramBg,
              { backgroundColor: card.colour, experimental_backgroundImage: `linear-gradient(160deg, ${card.colour}, #1F1B16)` },
            ]}>
            <ThemedText style={styles.monogram}>{monogram(card.name)}</ThemedText>
          </View>
        )}
        <View style={styles.scrim}>
          <View style={[styles.tag, { backgroundColor: card.colour }]}>
            <ThemedText type="small" style={styles.onPhoto}>
              {card.symbol} {APPROACH_LABELS[card.approach]}
            </ThemedText>
          </View>
          <ThemedText type="subtitle" style={styles.onPhoto}>
            {card.name}
          </ThemedText>
          <ThemedText style={styles.onPhoto}>{card.idea}</ThemedText>
        </View>
        <Animated.View style={[styles.stamp, styles.stampLove, { opacity: loveHint }]}>
          <ThemedText type="smallBold" style={styles.stampText}>
            LOVE
          </ThemedText>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampNo, { opacity: noHint }]}>
          <ThemedText type="smallBold" style={styles.stampText}>
            NOT FOR ME
          </ThemedText>
        </Animated.View>
      </Animated.View>
      {photo ? (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(photo.page)}>
          <ThemedText type="small" themeColor="textSecondary" style={[styles.center, styles.credit]}>
            {photo.credit}
          </ThemedText>
        </Pressable>
      ) : null}

      <View style={styles.actions}>
        <RoundButton label="✕" caption="Not for me" colour={theme.danger} onPress={() => rate('no')} />
        <RoundButton label="?" caption="Don’t know" colour={theme.textSecondary} onPress={() => rate('unknown')} />
        <RoundButton label="♥" caption="Love" colour={theme.accent} onPress={() => rate('love')} />
      </View>

      <Row style={styles.between}>
        {index > 0 ? <Button label="Back" kind="secondary" small onPress={back} /> : <View />}
        <Button
          label="Skip the rest"
          kind="secondary"
          small
          onPress={() => setProgress((p) => ({ ...p, index: INFLUENCES.length }))}
        />
      </Row>
      {onCancel && <Button label="Cancel" kind="secondary" small onPress={onCancel} />}
    </View>
  );
}

function RoundButton({
  label,
  caption,
  colour,
  onPress,
}: {
  label: string;
  caption: string;
  colour: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={caption} onPress={onPress} style={styles.roundWrap}>
      <View style={[styles.round, { borderColor: colour }]}>
        <ThemedText style={[styles.roundLabel, { color: colour }]}>{label}</ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {caption}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  center: { textAlign: 'center' },
  between: { justifyContent: 'space-between' },
  card: {
    borderWidth: 3,
    borderRadius: Spacing.four,
    overflow: 'hidden',
    height: 440,
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    justifyContent: 'flex-end',
    userSelect: 'none',
    cursor: 'grab',
  },
  // Dark fade at the bottom so white text reads over any photo.
  scrim: {
    padding: Spacing.four,
    paddingTop: Spacing.six,
    gap: Spacing.two,
    experimental_backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.55) 30%, rgba(0,0,0,0.85))',
  },
  onPhoto: { color: '#FFFFFF' },
  tag: { alignSelf: 'flex-start', borderRadius: Spacing.three, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  monogramBg: { alignItems: 'center', justifyContent: 'center', paddingBottom: 140 },
  monogram: { color: '#FFFFFF', fontSize: 96, lineHeight: 110, fontWeight: '700', opacity: 0.9 },
  credit: { fontSize: 11, lineHeight: 14 },
  stamp: { position: 'absolute', top: Spacing.three, borderWidth: 2, borderRadius: Spacing.two, paddingHorizontal: 8 },
  stampLove: { left: Spacing.three, borderColor: '#6E9F7F', backgroundColor: '#6E9F7F' },
  stampNo: { right: Spacing.three, borderColor: '#C4522F', backgroundColor: '#C4522F' },
  stampText: { color: '#FFFFFF' },
  actions: { flexDirection: 'row', justifyContent: 'space-around' },
  roundWrap: { alignItems: 'center', gap: Spacing.one },
  round: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  roundLabel: { fontSize: 26, lineHeight: 32 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderWidth: 1, borderColor: Colors.light.border, paddingVertical: Spacing.one, paddingHorizontal: Spacing.two, borderRadius: Spacing.three },
  legacy: { flexWrap: 'nowrap' },
  footer: { gap: Spacing.three, marginTop: Spacing.three, paddingTop: Spacing.four, borderTopWidth: 1 },
  footerLinks: { justifyContent: 'space-between' },
  flex: { flex: 1 },
});
