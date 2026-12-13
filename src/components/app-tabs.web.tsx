import { Tabs, TabList, TabTrigger, TabSlot, TabTriggerSlotProps, TabListProps } from 'expo-router/ui';
import { Pressable, View, StyleSheet } from 'react-native';

import { Colors, MaxContentWidth, Shadows, Spacing } from '@/constants/theme';
import { HOME } from '@/lib/routes';

import { SettingsButton } from './settings-button';
import { TabTour } from './tab-tour';
import { TheoFigure } from './theo';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href={HOME} asChild>
            <TabButton>Today</TabButton>
          </TabTrigger>
          <TabTrigger name="week" href="/week" asChild>
            <TabButton>Week</TabButton>
          </TabTrigger>
          <TabTrigger name="coach" href="/coach" asChild>
            <TabButton>Coach</TabButton>
          </TabTrigger>
          <TabTrigger name="progress" href="/progress" asChild>
            <TabButton>Progress</TabButton>
          </TabTrigger>
          <TabTrigger name="vision" href="/vision" asChild>
            <TabButton>Vision</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
      <TabTour bottom={16} />
    </Tabs>
  );
}

export function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type={isFocused ? 'backgroundSelected' : 'backgroundElement'} style={styles.tabButtonView}>
        <ThemedText type={isFocused ? 'smallBold' : 'small'} themeColor={isFocused ? 'accent' : 'textSecondary'}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        <View style={styles.brand}>
          <View style={styles.brandLogo}>
            <TheoFigure size={28} />
          </View>
          <ThemedText type="smallBold" themeColor="accent" style={styles.brandText}>
            Eudaimonia
          </ThemedText>
        </View>
        {props.children}
        <View style={styles.gearWrap}>
          <SettingsButton size={34} />
        </View>
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    width: '100%',
    padding: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.five,
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.one,
    maxWidth: MaxContentWidth,
    borderWidth: 1,
    borderColor: Colors.light.border,
    boxShadow: Shadows.card,
  },
  brand: { marginRight: 'auto', flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  brandLogo: { width: 28, height: 28, borderRadius: 14, overflow: 'hidden' },
  brandText: { fontSize: 16 },
  pressed: { opacity: 0.7 },
  gearWrap: { marginLeft: Spacing.two },
  tabButtonView: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: Spacing.three,
  },
});
