// Where Google sign-in returns on phones (eudaimonia://auth-callback). The sign-in itself is finished by
// src/lib/social-auth.ts; if the app was opened here, just go home.
import { Redirect } from 'expo-router';

import { HOME } from '@/lib/routes';

export default function AuthCallback() {
  return <Redirect href={HOME} />;
}
