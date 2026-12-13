// What every tab shows while setup isn't finished: Theo, nudging them back to their coach.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PhilosopherGuide } from '@/components/philosopher-guide';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { nextSetupStep } from '@/lib/setup';
import { useStore } from '@/state/store';

export function FinishSetup({ title }: { title: string }) {
  const { data } = useStore();
  const next = nextSetupStep(data);
  return (
    <Screen>
      <ThemedText type="subtitle">{title}</ThemedText>
      <Card>
        <PhilosopherGuide message="This is your new home, friend, but it's still empty. Let's finish setting up with your coach first, then everything here fills in with your vision, habits and week." />
        {next && (
          <View style={styles.next}>
            <ThemedText type="smallBold">Next: {next.title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {next.detail}
            </ThemedText>
          </View>
        )}
        <Button label="Finish setting up with my coach →" onPress={() => router.navigate('/onboarding')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  next: { gap: Spacing.one },
});
