import { Redirect } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

export default function TabsLayout() {
  // No tabs until the first session is done: onboarding walks them through it, full screen.
  if (!isSetupComplete(useStore().data)) return <Redirect href="/onboarding" />;
  return <AppTabs />;
}
