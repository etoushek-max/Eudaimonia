// Saves the unfinished onboarding (see src/lib/onboarding-draft.ts) on this device only.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseOnboardingDraft, type OnboardingDraft } from '@/lib/onboarding-draft';

const KEY = 'eudaimonia:onboarding-draft';

export async function loadOnboardingDraft(): Promise<OnboardingDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? parseOnboardingDraft(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveOnboardingDraft(draft: OnboardingDraft): void {
  AsyncStorage.setItem(KEY, JSON.stringify(draft)).catch((e) => console.warn('Could not save your progress', e));
}

export function clearOnboardingDraft(): void {
  AsyncStorage.removeItem(KEY).catch(() => {});
}
