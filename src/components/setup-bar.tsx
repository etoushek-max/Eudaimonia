// Top of each setup screen: Back (when there's a step to go back to) and Main menu.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Row } from '@/components/ui';
import { HOME } from '@/lib/routes';
import { setBrowsingDuringSetup } from '@/lib/setup-browse';

/** `left` replaces Back on the first step (e.g. "Already have an account? Sign in"), on the same row. */
export function SetupBar({ onBack, left }: { onBack?: () => void; left?: React.ReactNode }) {
  return (
    <Row style={styles.bar}>
      {left ?? (onBack ? <Button label="← Back" kind="secondary" small onPress={onBack} /> : <View />)}
      <Button
        label="Main menu"
        kind="secondary"
        small
        onPress={() => {
          // Setup stays open underneath, so "Finish setting up" returns to exactly where they were.
          setBrowsingDuringSetup(true);
          router.push(HOME);
        }}
      />
    </Row>
  );
}

const styles = StyleSheet.create({
  bar: { justifyContent: 'space-between', flexWrap: 'nowrap', gap: 8 },
});
