// Theo shows them around, once, right after the first session: he opens each tab as he explains it.
// Skippable; "Show me around again" in Settings brings it back.
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { PhilosopherGuide } from '@/components/philosopher-guide';
import { ThemedText } from '@/components/themed-text';
import { Button, Row } from '@/components/ui';
import { MaxContentWidth, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HOME } from '@/lib/routes';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

const STOPS: { href: Href; line: string }[] = [
  {
    href: HOME,
    line: 'This is Today: your plan for the day and your tiny habits. Tick them off as you go. Small steps, taken daily, become a life.',
  },
  {
    href: '/week',
    line: 'Your Week. Plan it with your coach, or add things yourself, and send them to your calendar.',
  },
  {
    href: '/coach',
    line: 'Your coach lives here. Talk any time, and do a short check-in each day. It takes less than a minute.',
  },
  {
    href: '/progress',
    line: 'Progress. Your vision fills with colour as you keep your habits, and your weekly review lives here.',
  },
  {
    href: '/vision',
    line: 'And your Vision, in your own words. Come back to it whenever you need to remember why.',
  },
  {
    href: HOME,
    line: 'One last thing: the gear at the top right holds your life map, your influences and your settings. That is everything. Go well, friend.',
  },
];

export function TabTour({ bottom }: { bottom: number }) {
  const { data, setTourDone } = useStore();
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const show = isSetupComplete(data) && !data.tourDoneAt;

  useEffect(() => {
    if (show) router.navigate(STOPS[step].href);
  }, [show, step]);

  if (!show) return null;
  const last = step === STOPS.length - 1;
  const finish = () => {
    setTourDone(true);
    setStep(0);
    router.navigate(HOME);
  };

  return (
    <View pointerEvents="box-none" style={[styles.layer, { bottom }]}>
      <Animated.View
        entering={FadeInDown.duration(350)}
        style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
        <PhilosopherGuide message={STOPS[step].line} size={56} />
        <Row style={styles.actions}>
          <ThemedText type="small" themeColor="textSecondary">
            {step + 1} of {STOPS.length}
          </ThemedText>
          <Row style={styles.buttons}>
            {!last && <Button label="Skip" kind="secondary" small onPress={finish} />}
            <Button label={last ? 'Let’s begin' : 'Next'} small onPress={() => (last ? finish() : setStep(step + 1))} />
          </Row>
        </Row>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: Spacing.three },
  card: {
    width: '100%',
    maxWidth: MaxContentWidth,
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.two,
    boxShadow: Shadows.raised,
  },
  actions: { justifyContent: 'space-between', alignItems: 'center', flexWrap: 'nowrap' },
  buttons: { gap: Spacing.two },
});
