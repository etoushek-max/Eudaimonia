// First run, after sign-in: life map → "Make it yours" → first session with the coach, full screen
// with no tabs. Once the coach saves their vision, Theo offers to show them around the tabs.
import { Redirect } from 'expo-router';
import { useState } from 'react';

import { CoachScreen } from '@/components/coach-screen';
import { HOME } from '@/lib/routes';
import { isSetupComplete } from '@/lib/setup';
import { useStore } from '@/state/store';

export default function Onboarding() {
  const { data } = useStore();
  // Only skip ahead if setup was already done on arrival; finishing it here shows the hand-off first.
  const [doneOnArrival] = useState(() => isSetupComplete(data));
  if (doneOnArrival) return <Redirect href={HOME} />;
  return <CoachScreen onboarding />;
}
