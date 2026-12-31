// "Zoom in" on one life-map area: rate its parts, add their own, pick what matters most.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { RatingScale } from '@/components/life-map';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Pill, Row } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  AREA_PARTS,
  MAX_OWN_PARTS,
  MAX_PART_NAME,
  PART_HINTS,
  parseAreaDetail,
  partEnds,
  type AreaDetail,
} from '@/lib/area-detail';

export function AreaDetailForm({
  area,
  overall,
  previous,
  onDone,
  onCancel,
}: {
  area: string;
  /** Their overall score for the area on the latest life map. */
  overall: number | undefined;
  /** Last breakdown of this area, shown as "last time" and used to carry over their own parts. */
  previous: AreaDetail | null;
  onDone: (detail: AreaDetail) => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  const suggested = AREA_PARTS[area] ?? [];
  const [own, setOwn] = useState<string[]>(previous?.own ?? []);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [mostImportant, setMostImportant] = useState<string | null>(null);
  const [why, setWhy] = useState('');
  const [newPart, setNewPart] = useState('');

  const parts = [...suggested, ...own];
  const rated = parts.filter((p) => scores[p] !== undefined);
  const trimmed = newPart.trim();
  const duplicate = parts.some((p) => p.toLowerCase() === trimmed.toLowerCase());
  const canAdd = trimmed.length > 0 && !duplicate && own.length < MAX_OWN_PARTS;

  const addPart = () => {
    if (!canAdd) return;
    setOwn((o) => [...o, trimmed.slice(0, MAX_PART_NAME)]);
    setNewPart('');
  };
  const removePart = (part: string) => {
    setOwn((o) => o.filter((p) => p !== part));
    setScores(({ [part]: _removed, ...rest }) => rest);
    if (mostImportant === part) setMostImportant(null);
  };

  const save = () => {
    // Own parts without a score are dropped rather than blocking the save.
    const keptOwn = own.filter((p) => scores[p] !== undefined);
    const detail = parseAreaDetail({
      area,
      scores: Object.fromEntries(rated.map((p) => [p, scores[p]])),
      own: keptOwn,
      mostImportant: mostImportant && scores[mostImportant] !== undefined ? mostImportant : null,
      why,
      takenAt: new Date().toISOString(),
    });
    if (detail) onDone(detail);
  };

  const input = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Zoom in on {area}
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          {overall ? `You rated ${area} ${overall}/10 overall. ` : ''}How is each part of it going? 1 is
          far from what you want, 10 is just how you want it. Skip
          any that don’t apply, and add anything that’s missing.
        </ThemedText>
      </View>

      {parts.map((part) => {
        const last = previous?.scores[part];
        const isOwn = own.includes(part);
        return (
          <Card key={part}>
            <Row style={styles.between}>
              <ThemedText type="smallBold">
                {part}
                {isOwn ? ' · yours' : ''}
              </ThemedText>
              <Row>
                {last !== undefined && (
                  <ThemedText type="small" themeColor="textSecondary">
                    last time {last}
                  </ThemedText>
                )}
                {isOwn && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${part}`}
                    hitSlop={8}
                    onPress={() => removePart(part)}>
                    <ThemedText type="smallBold" themeColor="textSecondary">
                      ✕
                    </ThemedText>
                  </Pressable>
                )}
              </Row>
            </Row>
            {!isOwn && PART_HINTS[part] ? (
              <ThemedText type="small" themeColor="textSecondary">
                {PART_HINTS[part]}
              </ThemedText>
            ) : null}
            <RatingScale
              label={part}
              ends={partEnds(part)}
              value={scores[part]}
              onChange={(n) => setScores((s) => ({ ...s, [part]: n }))}
            />
          </Card>
        );
      })}

      {own.length < MAX_OWN_PARTS && (
        <Card>
          <ThemedText type="smallBold">Add your own</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Something else that matters to you here{area === 'Body' ? ', like a specific injury, or drinking' : ''}?
          </ThemedText>
          <Row style={styles.addRow}>
            <TextInput
              style={[input, styles.flex]}
              placeholder="Name it in your own words"
              placeholderTextColor={theme.textSecondary}
              value={newPart}
              onChangeText={setNewPart}
              onSubmitEditing={addPart}
              maxLength={MAX_PART_NAME}
              returnKeyType="done"
            />
            <Button label="Add" kind="secondary" small onPress={addPart} disabled={!canAdd} />
          </Row>
          {duplicate && trimmed.length > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              That one’s already on the list.
            </ThemedText>
          )}
        </Card>
      )}

      {rated.length > 1 && (
        <Card>
          <ThemedText type="smallBold">Which one matters most to you right now?</ThemedText>
          <Row style={styles.chips}>
            {rated.map((p) => (
              <Pill
                key={p}
                label={`${p} · ${scores[p]}`}
                selected={mostImportant === p}
                onPress={() => setMostImportant(mostImportant === p ? null : p)}
              />
            ))}
          </Row>
          {mostImportant && (
            <TextInput
              style={[input, styles.why]}
              placeholder={`Why ${mostImportant.toLowerCase()}? (optional)`}
              placeholderTextColor={theme.textSecondary}
              value={why}
              onChangeText={setWhy}
              maxLength={300}
              multiline
            />
          )}
        </Card>
      )}

      <Button
        label={rated.length ? 'Save' : 'Rate at least one part'}
        disabled={rated.length === 0}
        onPress={save}
      />
      <Button label="Not now" kind="secondary" small onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  header: { gap: Spacing.two },
  between: { justifyContent: 'space-between', flexWrap: 'nowrap', gap: Spacing.two },
  addRow: { flexWrap: 'nowrap' },
  chips: { flexWrap: 'wrap', gap: Spacing.two },
  flex: { flex: 1 },
  input: {
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: Spacing.three,
    fontSize: 16,
  },
  why: { minHeight: 70 },
});
