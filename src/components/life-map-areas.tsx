// Life map, step 1: tap the areas of life they care about, or add their own.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Pill, Row } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { GUIDE_DROPPED, GUIDE_MAX_CUSTOM, GUIDE_TOO_FEW, guidePicked } from '@/lib/guide';
import { cleanAreaName, LIFE_AREAS, MAX_CUSTOM, MAX_CUSTOM_LENGTH, MIN_AREAS } from '@/lib/life-map';

export function ChooseAreas({
  areas,
  custom,
  onChange,
  onCustomChange,
  onSay,
  onNext,
}: {
  /** Chosen areas (ours and theirs). */
  areas: string[];
  /** Every area they have typed in, chosen or not. */
  custom: string[];
  onChange: (areas: string[]) => void;
  onCustomChange: (custom: string[]) => void;
  /** What the guide says in reply. */
  onSay: (line: string) => void;
  onNext: () => void;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState('');

  const toggle = (name: string, isCustom: boolean) => {
    if (areas.includes(name)) {
      onChange(areas.filter((a) => a !== name));
      onSay(GUIDE_DROPPED);
    } else {
      onChange([...areas, name]);
      onSay(guidePicked(name, isCustom));
    }
  };

  const add = () => {
    const name = cleanAreaName(draft);
    if (!name) return;
    const ours = LIFE_AREAS.find((a) => a.name.toLowerCase() === name.toLowerCase());
    const theirs = custom.find((c) => c.toLowerCase() === name.toLowerCase());
    setDraft('');
    if (ours || theirs) {
      const existing = ours?.name ?? theirs!;
      if (!areas.includes(existing)) toggle(existing, !ours);
      return;
    }
    if (custom.length >= MAX_CUSTOM) {
      onSay(GUIDE_MAX_CUSTOM);
      return;
    }
    onCustomChange([...custom, name]);
    onChange([...areas, name]);
    onSay(guidePicked(name, true));
  };

  const enough = areas.length >= MIN_AREAS;
  return (
    <>
      <View style={styles.grid}>
        {LIFE_AREAS.map((area) => {
          const on = areas.includes(area.name);
          return (
            <Pressable
              key={area.name}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${area.name}: ${area.hint}`}
              onPress={() => toggle(area.name, false)}
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: on ? theme.accentSoft : theme.backgroundElement,
                  borderColor: on ? theme.accent : theme.border,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
              ]}>
              <ThemedText type="smallBold" style={on ? { color: theme.accent } : undefined}>
                {on ? '✓ ' : ''}
                {area.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {area.hint}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      <ThemedText type="smallBold">Something else that matters to you?</ThemedText>
      {custom.length > 0 && (
        <Row style={styles.chips}>
          {custom.map((c) => (
            <Pill key={c} label={areas.includes(c) ? `✓ ${c}` : c} selected={areas.includes(c)} onPress={() => toggle(c, true)} />
          ))}
        </Row>
      )}
      {custom.length < MAX_CUSTOM && (
        <View style={styles.addRow}>
          <TextInput
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
            placeholder="e.g. Being a dad, Music, My faith"
            placeholderTextColor={theme.textSecondary}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            maxLength={MAX_CUSTOM_LENGTH}
            returnKeyType="done"
          />
          <Button label="Add" kind="secondary" disabled={!cleanAreaName(draft)} onPress={add} />
        </View>
      )}

      <Button
        label={enough ? `Next · ${areas.length} areas` : `Choose at least ${MIN_AREAS} (${areas.length}/${MIN_AREAS})`}
        disabled={!enough}
        onPress={() => (enough ? onNext() : onSay(GUIDE_TOO_FEW))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    borderWidth: 1.5,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  chips: { flexWrap: 'wrap', gap: Spacing.two },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: {
    flex: 1,
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
});
