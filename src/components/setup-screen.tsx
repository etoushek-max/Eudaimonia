// The first tab while setup is running: three steps, then it becomes "Today".
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { nextSetupStep, setupSteps, type SetupStepKey } from '@/lib/setup';
import { useStore } from '@/state/store';

export function SetupScreen() {
  const { data } = useStore();
  const theme = useTheme();
  const steps = setupSteps(data);
  const next = nextSetupStep(data);
  const doneCount = steps.filter((s) => s.done).length;

  const go = (key: SetupStepKey) => {
    // The coach tab runs the life map → "Make it yours" → first session flow.
    if (key === 'influences') router.navigate({ pathname: '/coach', params: { influences: 'edit' } });
    else router.navigate('/coach');
  };

  const nextLabel: Record<SetupStepKey, string> = {
    lifeMap: 'Map my life',
    influences: 'Make it mine',
    session: data.coachThread.length > 0 ? 'Continue with my coach' : 'Meet my coach',
  };

  return (
    <Screen>
      <View style={styles.header}>
        <ThemedText type="smallBold" themeColor="accent" style={styles.eyebrow}>
          SETUP · {doneCount} OF {steps.length} DONE
        </ThemedText>
        <ThemedText type="subtitle" accessibilityRole="header">
          Creating the Life You Want
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          Three short steps to set you up. You can find and update all of this any time in Settings, behind the ⚙
          gear.
        </ThemedText>
      </View>

      {steps.map((step, i) => {
        const isNext = next?.key === step.key;
        return (
          <Animated.View key={step.key} entering={FadeInDown.delay(100 + i * 100).duration(450)}>
            <Card style={isNext && { borderColor: theme.accent, borderWidth: 2 }}>
              <View style={styles.stepRow}>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: step.done ? theme.sage : isNext ? theme.accent : theme.backgroundSelected },
                  ]}>
                  <ThemedText type="smallBold" style={{ color: step.done || isNext ? theme.onAccent : theme.textSecondary }}>
                    {step.done ? '✓' : i + 1}
                  </ThemedText>
                </View>
                <View style={styles.flex}>
                  <ThemedText type="smallBold" style={step.done && { color: theme.textSecondary }}>
                    {step.title}
                    {step.done ? ' · done' : ''}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {step.detail}
                  </ThemedText>
                </View>
              </View>
              {isNext && <Button label={nextLabel[step.key]} onPress={() => go(step.key)} />}
            </Card>
          </Animated.View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.two },
  eyebrow: { letterSpacing: 1.5 },
  stepRow: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  badge: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: Spacing.half },
});
