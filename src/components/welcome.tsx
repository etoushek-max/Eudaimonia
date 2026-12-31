// First-run welcome: gets people excited about what they're starting, sets honest
// expectations (coach not therapist, AI can be wrong, privacy), and records agreement to the terms.
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { TheoFigure } from '@/components/theo';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, notify, Screen } from '@/components/ui';
import { Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CRISIS_DIRECTORY_URL, PROTOTYPE_AI_NOTICE, TERMS_URL, TESTING_NOTICE } from '@/lib/consent';
import { useStore } from '@/state/store';

const PILLARS = [
  {
    icon: '🎯',
    title: 'Intention',
    text: 'We’ll get clear on what a flourishing life means to you, in your own words.',
  },
  {
    icon: '🧭',
    title: 'Objectives',
    text: 'We’ll turn that vision into a few clear goals in the parts of life that matter most right now.',
  },
  {
    icon: '🤝',
    title: 'Accountability',
    text: 'Your coach will actively check in, notice when you slip, and help you get back on track, kindly and without shame.',
  },
  {
    icon: '🌱',
    title: 'Daily progress',
    text: 'You’ll take small steps each day, and see them add up to the life you’re creating.',
  },
] as const;

/** Staggered entrance so the page unfolds as they read. */
const enter = (step: number) => FadeInDown.delay(150 + step * 110).duration(550);

export function Welcome() {
  const theme = useTheme();
  const { agreeToTerms } = useStore();

  const openTerms = () => {
    if (TERMS_URL) Linking.openURL(TERMS_URL);
    else notify('Terms & conditions', 'Our terms & conditions page is coming soon to our website.');
  };

  return (
    <Screen>
      {/* Hero */}
      <View style={styles.hero}>
        <Animated.View
          entering={ZoomIn.springify().damping(12)}
          style={[styles.logo, { boxShadow: Shadows.button }]}
          accessible={false}>
          {/* Theo, the coach, is the app's logo for now. */}
          <TheoFigure size={112} />
        </Animated.View>
        <Animated.View entering={enter(0)} style={styles.heroText}>
          <ThemedText type="smallBold" themeColor="accent" style={styles.eyebrow}>
            WELCOME TO EUDAIMONIA
          </ThemedText>
          <ThemedText type="title" style={styles.center} accessibilityRole="header">
            Stop just{' '}
            <ThemedText type="title" style={styles.italic}>
              living your life
            </ThemedText>
            ,{' '}
            <ThemedText type="title" themeColor="accent">
              and start creating it.
            </ThemedText>
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={[styles.center, styles.lead]}>
            Daily coaching inspired by the ideas of leading coaches, authors and thinkers, across body, mind,
            relationships, career, money and more.
          </ThemedText>
        </Animated.View>
      </View>

      {/* What's ahead */}
      <View style={styles.pillars}>
        {PILLARS.map((p, i) => (
          <Animated.View key={p.title} entering={enter(i + 1)} style={styles.pillarWrap}>
            <Card style={styles.pillar}>
              <View style={[styles.iconBubble, { backgroundColor: theme.accentSoft }]}>
                <ThemedText style={styles.icon}>{p.icon}</ThemedText>
              </View>
              <ThemedText type="smallBold" style={styles.pillarTitle}>
                {p.title}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {p.text}
              </ThemedText>
            </Card>
          </Animated.View>
        ))}
      </View>

      {/* Honest words */}
      <Animated.View entering={enter(5)} style={styles.section}>
        <ThemedText type="subtitle" accessibilityRole="header">
          A few honest words first
        </ThemedText>

        <Card>
          <ThemedText type="smallBold">🧡 A coach, not a therapist</ThemedText>
          <ThemedText>
            We’ll go deep into the parts of your life that matter most. But note: this is not therapy, and Eudaimonia is
            not a therapist. It’s a coach, here to help you get clear on what you want and go after it.
          </ThemedText>
          <ThemedText type="smallBold">Your coach guides. You create.</ThemedText>
          <View style={[styles.inset, { backgroundColor: theme.accentSoft }]}>
            <ThemedText type="small">
              If you’re struggling or in crisis, please reach out to a person right now: call or text 988 in the US or
              Canada, or your local emergency number.
            </ThemedText>
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(CRISIS_DIRECTORY_URL)}>
              <ThemedText type="small" themeColor="accent" style={styles.underline}>
                Elsewhere: find a free, confidential line near you at findahelpline.com →
              </ThemedText>
            </Pressable>
          </View>
        </Card>

        <Card>
          <ThemedText type="smallBold">✨ AI can make mistakes</ThemedText>
          <ThemedText>
            Your coach is powered by AI, and AI can make mistakes. It can be wrong, misunderstand you, or sound surer
            than it should. Don’t trust it blindly. Weigh what it says, and for health, mental-health, medical, legal or
            financial matters, seek help from a qualified professional.
          </ThemedText>
        </Card>

        <Card>
          <ThemedText type="smallBold">🔒 Your privacy, protected</ThemedText>
          <ThemedText>
            What you share here is personal, and we treat it that way. No ads, and we never sell your data.
          </ThemedText>
          <Pressable accessibilityRole="link" onPress={openTerms}>
            <ThemedText type="linkPrimary">Read our terms & conditions →</ThemedText>
          </Pressable>
          {TESTING_NOTICE && (
            <View style={[styles.inset, { backgroundColor: theme.backgroundSelected }]}>
              <ThemedText type="smallBold">While we’re testing</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Eudaimonia is in early testing (alpha/beta). What you type or say to your coach is sent to OpenAI to
                create its replies. Use the same judgment you would with any AI chatbot, and leave out anything you
                wouldn’t want to share.
              </ThemedText>
            </View>
          )}
          {PROTOTYPE_AI_NOTICE && (
            <View style={[styles.inset, { backgroundColor: theme.backgroundSelected }]}>
              <ThemedText type="small" themeColor="textSecondary">
                Prototype note: while we test, your coach’s replies come from Google Gemini’s free tier, and Google may
                use what’s sent to improve its products. Please use made-up details for now.
              </ThemedText>
            </View>
          )}
        </Card>
      </Animated.View>

      {/* Agreement */}
      <Animated.View entering={enter(6)} style={styles.agree}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          By continuing, you confirm that you have read and agree to the{' '}
          <ThemedText type="small" themeColor="accent" style={styles.underline} onPress={openTerms}>
            terms & conditions
          </ThemedText>{' '}
          on our website.
        </ThemedText>
        <Button label="Yes, I agree, and I’m ready to create" onPress={agreeToTerms} />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.four, paddingTop: Spacing.four, paddingBottom: Spacing.two },
  logo: { width: 112, height: 112, borderRadius: 56, overflow: 'hidden' },
  heroText: { alignItems: 'center', gap: Spacing.three },
  eyebrow: { letterSpacing: 2 },
  center: { textAlign: 'center' },
  italic: { fontStyle: 'italic' },
  lead: { fontSize: 18, lineHeight: 28, maxWidth: 560 },
  pillars: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  pillarWrap: { flexGrow: 1, flexBasis: 260 },
  pillar: { flex: 1 },
  iconBubble: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24, lineHeight: 30 },
  pillarTitle: { fontSize: 18, lineHeight: 24 },
  section: { gap: Spacing.three, paddingTop: Spacing.four },
  inset: { borderRadius: Spacing.three, padding: Spacing.three },
  agree: { gap: Spacing.three, paddingTop: Spacing.three },
  underline: { textDecorationLine: 'underline' },
});
