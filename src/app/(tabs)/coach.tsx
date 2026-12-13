import { CoachScreen } from '@/components/coach-screen';
import { FinishSetup } from '@/components/finish-setup';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

export default function CoachTab() {
  const { data, loaded } = useStore();
  // During setup the first session happens in onboarding, not here.
  if (loaded && !isSetupComplete(data)) return <FinishSetup title="Coach" />;
  return <CoachScreen />;
}
