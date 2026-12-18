import { router } from 'expo-router';
import { View } from 'react-native';

import { LifeMapWheel } from '@/components/life-map';

import { ProfileView } from '@/components/profile-view';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Screen } from '@/components/ui';
import { useStore } from '@/state/store';
import { FinishSetup } from '@/components/finish-setup';
import { isSetupComplete } from '@/lib/setup';

export default function VisionScreen() {
  const { data, loaded } = useStore();
  if (!loaded) return <Screen>{null}</Screen>;
  // During setup (opened from "Main menu"): nothing to use yet, just a nudge back to the coach.
  if (!isSetupComplete(data)) return <FinishSetup title="My vision" />;

  const latest = data.lifeMaps.at(-1);
  const previous = data.lifeMaps.at(-2);
  // Only outline the last map if it measured the same thing (potential vs. older satisfaction maps).
  const comparable =
    previous && (previous.scale ?? 'satisfaction') === (latest?.scale ?? 'satisfaction') ? previous : undefined;

  return (
    <Screen>
      <ThemedText type="subtitle">My vision</ThemedText>

      {latest && (
        <Card>
          <ThemedText type="smallBold">My life map</ThemedText>
          <View style={{ alignItems: 'center' }}>
            <LifeMapWheel scores={latest.scores} focus={latest.focus} previous={comparable?.scores} />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Taken {new Date(latest.takenAt).toLocaleDateString()}
            {comparable ? `. Dashed line: ${new Date(comparable.takenAt).toLocaleDateString()}` : ''}. Gold is where you
            want to grow first.
          </ThemedText>
          <Button
            label="Update my life map"
            kind="secondary"
            onPress={() => router.navigate({ pathname: '/coach', params: { lifemap: 'retake' } })}
          />
        </Card>
      )}

      {data.profile ? (
        <>
          {data.profileUpdatedAt && (
            <ThemedText type="small" themeColor="textSecondary">
              Last updated {new Date(data.profileUpdatedAt).toLocaleDateString()}. Your coach updates this after your
              first session and each weekly review.
            </ThemedText>
          )}
          <Card>
            <ProfileView profile={data.profile} />
          </Card>
          <Button label="Talk to my coach about my vision" onPress={() => router.navigate('/coach')} />
        </>
      ) : (
        <Card>
          <ThemedText>
            Your Vision Profile appears here after you meet your coach: your eudaimonia in your own words, your vision
            picture, and your active habits.
          </ThemedText>
          <Button label="Meet my coach" onPress={() => router.navigate('/coach')} />
        </Card>
      )}
    </Screen>
  );
}
