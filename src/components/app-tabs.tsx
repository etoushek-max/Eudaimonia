import { NativeTabs } from "expo-router/native-tabs";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
          <NativeTabs.Trigger.Label>Theo</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="bubble.left.and.bubble.right" md="chat" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="progress">
          <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="chart.bar" md="insights" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="me">
          <NativeTabs.Trigger.Label>Me</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="person.crop.circle" md="person" />
        </NativeTabs.Trigger>
      </NativeTabs>
      {/* Theo's tour of the tabs, once, right after the first session. */}
      <TabTour bottom={insets.bottom + 64} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
