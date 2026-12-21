import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { visionItems } from '@/lib/profile';

import { ThemedText } from './themed-text';

export function ProfileView({ profile }: { profile: string }) {
  return (
    <View style={styles.wrap}>
      {visionItems(profile).map((item, i) => {
        switch (item.kind) {
          case 'title':
            return (
              <ThemedText key={i} type="smallBold" style={styles.title}>
                {item.text}
              </ThemedText>
            );
          case 'section':
            return (
              <ThemedText key={i} type="smallBold" themeColor="textSecondary" style={styles.section}>
                {item.text}
              </ThemedText>
            );
          case 'sub':
            return (
              <ThemedText key={i} type="smallBold" style={styles.sub}>
                {item.text}
              </ThemedText>
            );
          case 'habit':
            return (
              <ThemedText key={i}>
                • <ThemedText type="smallBold">{item.name}</ThemedText>
                {item.details ? ` — ${item.details}` : ''}
              </ThemedText>
            );
          case 'bullet':
            return <ThemedText key={i}>• {item.text}</ThemedText>;
          default:
            return <ThemedText key={i}>{item.text}</ThemedText>;
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.one },
  title: { fontSize: 18, lineHeight: 26 },
  section: { marginTop: Spacing.three, letterSpacing: 0.5 },
  sub: { marginTop: Spacing.two },
});
