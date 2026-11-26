import { NativeTabs } from "expo-router/native-tabs";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SettingsButton } from "@/components/settings-button";

import { Colors } from "@/constants/theme";
import { isSetupComplete } from "@/lib/setup";
import { useStore } from "@/state/store";

export default function AppTabs() {
  const colors = Colors.light;
  const setupDone = isSetupComplete(useStore().data);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.fill}>
      <NativeTabs
        // Rebuilt once when setup completes, so the first tab switches from Setup to Today.
        key={setupDone ? "today" : "setup"}
        backgroundColor={colors.background}
        indicatorColor={colors.backgroundSelected}
        tintColor={colors.accent}
        labelStyle={{ selected: { color: colors.accent } }}
      >
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>
            {setupDone ? "Today" : "Setup"}
          </NativeTabs.Trigger.Label>
          {setupDone ? (
            <NativeTabs.Trigger.Icon sf="sun.max" md="today" />
          ) : (
            <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
          )}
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
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gear: { position: "absolute", right: 16 },
});
