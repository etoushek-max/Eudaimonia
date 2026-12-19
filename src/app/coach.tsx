// Old links (reminders, earlier versions) to /coach: the coach is the first tab now.
import { Redirect, useLocalSearchParams } from 'expo-router';

import { HOME } from '@/lib/routes';

export default function CoachRedirect() {
  const params = useLocalSearchParams<Record<string, string>>();
  return <Redirect href={{ pathname: HOME as '/', params }} />;
}
