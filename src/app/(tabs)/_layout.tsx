import { Redirect } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useBrowsingDuringSetup } from '@/lib/setup-browse';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

export default function TabsLayout() {
  const browsing = useBrowsingDuringSetup();
  // No tabs until the first session is done: onboarding walks them through it, full screen.
  // "Main menu" during setup lets them look around; each tab then just points back to setup.
  if (!isSetupComplete(useStore().data) && !browsing) return <Redirect href="/onboarding" />;
  return <AppTabs />;
}
