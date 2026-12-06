// Sign in (or create an account). New people meet it after Theo's life map and "make it yours", just
// before the first session; returning people can open it from the start of onboarding. For now with email + password;
// with a 6-digit email code once we have our own email sender (AUTH_MODE in src/state/auth.tsx).
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { PhilosopherGuide } from '@/components/philosopher-guide';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Screen } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { appleAvailable, signInWithApple, signInWithGoogle } from '@/lib/social-auth';
import { AUTH_MODE, MIN_PASSWORD, useAuth } from '@/state/auth';

interface Props {
  /** True for someone who already has an account (signing in on a new device). */
  returning?: boolean;
  /** Shows a Back button. */
  onBack?: () => void;
}

const TITLE = (returning: boolean) => (returning ? 'Welcome back' : 'Save your journey');
const THEO = (returning: boolean) =>
  returning
    ? 'Welcome back, friend. Sign in, and I will bring back everything you have built.'
    : 'Your map is drawn. Before you meet your coach, let us keep it safe, so it is never lost and follows you to any device.';

export function SignIn(props: Props) {
  return AUTH_MODE === 'code' ? <CodeSignIn {...props} /> : <PasswordSignIn {...props} />;
}

function BackButton({ onBack }: { onBack?: () => void }) {
  return onBack ? <Button label="Back" kind="secondary" small onPress={onBack} /> : null;
}

/** "Continue with Apple" (iPhone) and "Continue with Google", above the email form. */
function SocialSignIn({ onError }: { onError: (message: string | null) => void }) {
  const theme = useTheme();
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    appleAvailable().then(setApple);
  }, []);

  const run = async (signIn: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    onError(null);
    const err = await signIn();
    setBusy(false);
    if (err) onError(err);
  };

  return (
    <>
      {apple && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={24}
          style={styles.apple}
          onPress={() => run(signInWithApple)}
        />
      )}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => run(signInWithGoogle)}
        style={({ pressed }) => [
          styles.google,
          { borderColor: theme.border, backgroundColor: '#FFFFFF', opacity: busy ? 0.5 : pressed ? 0.8 : 1 },
        ]}>
        <ThemedText style={styles.googleG}>G</ThemedText>
        <ThemedText type="smallBold" style={{ color: '#1F1F1F' }}>
          Continue with Google
        </ThemedText>
      </Pressable>
      <View style={styles.orRow}>
        <View style={[styles.rule, { backgroundColor: theme.border }]} />
        <ThemedText type="small" themeColor="textSecondary">
          or use your email
        </ThemedText>
        <View style={[styles.rule, { backgroundColor: theme.border }]} />
      </View>
    </>
  );
}

function PasswordSignIn({ returning = false, onBack }: Props) {
  const theme = useTheme();
  const { passwordSignIn } = useAuth();
  const [create, setCreate] = useState(!returning);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const err = await passwordSignIn(email, password, create);
    setBusy(false);
    if (err) setError(err);
    // On success the session changes and the app moves on by itself.
  };

  const input = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];
  return (
    <Screen>
      <View style={styles.wrap}>
        <ThemedText type="subtitle">{TITLE(returning)}</ThemedText>
        <PhilosopherGuide message={THEO(returning)} />
        <Card style={styles.card}>
          <SocialSignIn onError={setError} />
          <TextInput
            style={input}
            placeholder="you@example.com"
            placeholderTextColor={theme.textSecondary}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            accessibilityLabel="Email address"
          />
          <TextInput
            style={input}
            placeholder={create ? `Choose a password (${MIN_PASSWORD}+ characters)` : 'Password'}
            placeholderTextColor={theme.textSecondary}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={create ? 'new-password' : 'current-password'}
            textContentType={create ? 'newPassword' : 'password'}
            accessibilityLabel="Password"
          />
          <Button
            label={busy ? 'One moment…' : create ? 'Create my account' : 'Sign in'}
            disabled={busy || !email.trim() || !password}
            onPress={submit}
          />
          <View style={styles.links}>
            <Button
              label={create ? 'I already have an account' : 'Create an account'}
              kind="secondary"
              small
              disabled={busy}
              onPress={() => {
                setCreate(!create);
                setError(null);
              }}
            />
          </View>
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }} accessibilityLiveRegion="polite">
              {error}
            </ThemedText>
          )}
        </Card>
        <ThemedText type="small" themeColor="textSecondary">
          Your data is saved to your private account, so only you can see it. You can delete it any time in Settings.
        </ThemedText>
        <BackButton onBack={onBack} />
      </View>
    </Screen>
  );
}

function CodeSignIn({ returning = false, onBack }: Props) {
  const theme = useTheme();
  const { sendCode, verifyCode } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    const err = await sendCode(email);
    setBusy(false);
    if (err) setError(err);
    else {
      setSentTo(email.trim().toLowerCase());
      setCode('');
    }
  };

  const verify = async () => {
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    const err = await verifyCode(sentTo, code);
    setBusy(false);
    if (err) setError(err);
    // On success the session changes and the app moves on by itself.
  };

  const input = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];
  return (
    <Screen>
      <View style={styles.wrap}>
        <ThemedText type="subtitle">{sentTo ? 'Check your email' : TITLE(returning)}</ThemedText>
        <PhilosopherGuide
          message={
            sentTo
              ? `I have sent a 6-digit code to ${sentTo}. Type it below. It may take a minute, and it can hide in spam.`
              : `${THEO(returning)} Use Apple or Google, or your email and I will send you a code.`
          }
        />
        <Card style={styles.card}>
          <SocialSignIn onError={setError} />
          {!sentTo ? (
            <>
              <TextInput
                style={input}
                placeholder="you@example.com"
                placeholderTextColor={theme.textSecondary}
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={send}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                accessibilityLabel="Email address"
              />
              <Button label={busy ? 'Sending…' : 'Send me a code'} disabled={busy || !email.trim()} onPress={send} />
            </>
          ) : (
            <>
              <TextInput
                style={[...input, styles.code]}
                placeholder="123456"
                placeholderTextColor={theme.textSecondary}
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 10))}
                onSubmitEditing={verify}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                accessibilityLabel="Sign-in code"
              />
              <Button label={busy ? 'Checking…' : 'Sign in'} disabled={busy || code.length < 6} onPress={verify} />
              <View style={styles.links}>
                <Button label="Send a new code" kind="secondary" small disabled={busy} onPress={send} />
                <Button
                  label="Use a different email"
                  kind="secondary"
                  small
                  disabled={busy}
                  onPress={() => {
                    setSentTo(null);
                    setError(null);
                  }}
                />
              </View>
            </>
          )}
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }} accessibilityLiveRegion="polite">
              {error}
            </ThemedText>
          )}
        </Card>
        <ThemedText type="small" themeColor="textSecondary">
          Your data is saved to your private account, so only you can see it. You can delete it any time in Settings.
        </ThemedText>
        <BackButton onBack={onBack} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  card: { gap: Spacing.three },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  input: {
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  code: { fontSize: 24, letterSpacing: 6, textAlign: 'center' },
  apple: { width: '100%', height: 48 },
  google: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  googleG: { fontWeight: '800', fontSize: 18, color: '#4285F4' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  rule: { flex: 1, height: 1 },
});
