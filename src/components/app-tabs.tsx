import { NativeTabs } from "expo-router/native-tabs";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SettingsButton } from "@/components/settings-button";
import { TabTour } from "@/components/tab-tour";

import { Colors } from "@/constants/theme";

export default function AppTabs() {
  const colors = Colors.light;
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.fill}>
      <NativeTabs
        backgroundColor={colors.background}
        indicatorColor={colors.backgroundSelected}
        tintColor={colors.accent}
        labelStyle={{ selected: { color: colors.accent } }}
      >
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="week">
          <NativeTabs.Trigger.Label>Week</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="coach">
          <NativeTabs.Trigger.Label>Coach</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf="bubble.left.and.bubble.right"
            md="chat"
          />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="progress">
          <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="chart.bar" md="insights" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="vision">
          <NativeTabs.Trigger.Label>Vision</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
        </NativeTabs.Trigger>
      </NativeTabs>
      {/* Settings, one tap away from every tab. */}
      <View style={[styles.gear, { top: insets.top + 8 }]}>
        <SettingsButton size={40} />
      </View>
      {/* Theo's tour of the tabs, once, right after the first session. */}
      <TabTour bottom={insets.bottom + 64} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gear: { position: "absolute", right: 16 },
});
