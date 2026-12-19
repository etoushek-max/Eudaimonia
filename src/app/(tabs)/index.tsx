// The first tab: Theo. One ongoing conversation, with today's list on top and a daily check-in.
import { CoachScreen } from '@/components/coach-screen';
import { FinishSetup } from '@/components/finish-setup';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

export default function TheoTab() {
  const { data, loaded } = useStore();
  // During setup the first session happens in onboarding, not here.
  if (loaded && !isSetupComplete(data)) return <FinishSetup title="Theo" />;
  return <CoachScreen />;
}
