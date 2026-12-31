// "Anyone else who's shaped you?": search our cards, or add anyone. Entries the app doesn't know are
// identified by the AI (server) and confirmed by the user; people from their own life are kept as written.
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { MicButton, useVoiceAvailable } from '@/components/mic-button';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Pill, Row } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { identify } from '@/lib/identify-client';
import {
  isPersonal,
  MAX_OWN,
  MAX_OWN_NAME,
  searchCards,
  type Candidate,
  type Influence,
  type OwnInfluence,
} from '@/lib/influences';

type Check =
  | { state: 'idle' }
  | { state: 'checking'; typed: string }
  | { state: 'confirm'; typed: string; matches: Candidate[]; error?: string };

const newId = () => `own-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function OwnInfluences({
  own,
  onChange,
  lovedCardIds,
  onLoveCard,
}: {
  own: OwnInfluence[];
  onChange: (own: OwnInfluence[]) => void;
  lovedCardIds: string[];
  onLoveCard: (card: Influence) => void;
}) {
  const theme = useTheme();
  // Looking someone up needs the server, which needs them signed in (like voice).
  const canLookUp = useVoiceAvailable();
  const [query, setQuery] = useState('');
  const [check, setCheck] = useState<Check>({ state: 'idle' });

  const typed = query.trim();
  const suggestions = searchCards(typed).filter((c) => !lovedCardIds.includes(c.id));
  const full = own.length >= MAX_OWN;
  const already = own.some((o) => o.typed.toLowerCase() === typed.toLowerCase() || o.name.toLowerCase() === typed.toLowerCase());

  const keep = (entry: Omit<OwnInfluence, 'id'>) => {
    onChange([...own, { ...entry, id: newId() }]);
    setQuery('');
    setCheck({ state: 'idle' });
  };
  const keepAsWritten = (text: string) =>
    keep({
      name: text,
      typed: text,
      kind: isPersonal(text) ? 'personal' : 'other',
      description: '',
      lens: '',
      caution: false,
      verified: isPersonal(text),
    });

  const add = async () => {
    if (!typed || full || already) return;
    if (isPersonal(typed) || !canLookUp) return keepAsWritten(typed);
    setCheck({ state: 'checking', typed });
    try {
      setCheck({ state: 'confirm', typed, matches: await identify(typed) });
    } catch (e) {
      setCheck({ state: 'confirm', typed, matches: [], error: e instanceof Error ? e.message : 'Lookup failed.' });
    }
  };

  const input = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];

  return (
    <View style={styles.wrap}>
      <ThemedText type="smallBold">Anyone else who’s shaped you?</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Authors, teachers, podcasts, faith, family. For someone you know, start with “my” (like “my grandad”).
      </ThemedText>

      {own.length > 0 && (
        <View style={styles.chips}>
          {own.map((o) => (
            <View key={o.id} style={[styles.chip, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <ThemedText type="small">
                {o.kind === 'personal' ? '🧡 ' : o.verified ? '✓ ' : ''}
                {o.name}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${o.name}`}
                hitSlop={8}
                onPress={() => onChange(own.filter((x) => x.id !== o.id))}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  ✕
                </ThemedText>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {check.state === 'idle' && !full && (
        <>
          <View style={styles.answer}>
            <TextInput
              style={[input, styles.flex]}
              placeholder="Search or add a name"
              placeholderTextColor={theme.textSecondary}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={add}
              maxLength={MAX_OWN_NAME}
              returnKeyType="done"
            />
            <MicButton onText={(t) => setQuery(t.trim().slice(0, MAX_OWN_NAME))} />
          </View>
          {suggestions.length > 0 && (
            <Row style={styles.chips}>
              {suggestions.map((c) => (
                <Pill
                  key={c.id}
                  label={c.name}
                  onPress={() => {
                    onLoveCard(c);
                    setQuery('');
                  }}
                />
              ))}
            </Row>
          )}
          {typed.length > 0 && (
            <Button
              label={already ? 'Already added' : `Add “${typed}”`}
              kind="secondary"
              disabled={already}
              onPress={add}
            />
          )}
        </>
      )}

      {check.state === 'checking' && (
        <Row>
          <ActivityIndicator color={theme.accent} />
          <ThemedText type="small" themeColor="textSecondary">
            Looking up “{check.typed}”…
          </ThemedText>
        </Row>
      )}

      {check.state === 'confirm' && (
        <Card>
          {check.matches.length > 0 ? (
            <>
              <ThemedText type="smallBold">
                {check.matches.length > 1 ? 'Which one do you mean?' : 'Is this who you mean?'}
              </ThemedText>
              {check.matches.map((m) => (
                <View key={m.name} style={styles.match}>
                  <ThemedText type="smallBold">{m.name}</ThemedText>
                  {m.description ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {m.description}
                    </ThemedText>
                  ) : null}
                  <Button
                    label="Yes, that’s the one"
                    small
                    onPress={() => keep({ ...m, typed: check.typed, verified: true })}
                  />
                </View>
              ))}
              <Button
                label={`None of these. Keep “${check.typed}”`}
                kind="secondary"
                small
                onPress={() => keepAsWritten(check.typed)}
              />
            </>
          ) : (
            <>
              <ThemedText type="small">
                {check.error
                  ? `${check.error} You can keep “${check.typed}” as you wrote it.`
                  : `We couldn’t identify “${check.typed}”. Keep it as you wrote it? Your coach will ask about it.`}
              </ThemedText>
              <Button label={`Keep “${check.typed}”`} small onPress={() => keepAsWritten(check.typed)} />
            </>
          )}
          <Button label="Cancel" kind="secondary" small onPress={() => setCheck({ state: 'idle' })} />
        </Card>
      )}

      {full && (
        <ThemedText type="small" themeColor="textSecondary">
          That’s {MAX_OWN}. Remove one to add another.
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.five,
    borderWidth: 1,
  },
  answer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  input: {
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: Spacing.three,
    fontSize: 16,
  },
  match: { gap: Spacing.one, paddingBottom: Spacing.two },
});
