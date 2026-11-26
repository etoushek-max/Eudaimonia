import type { AppData } from './types';

/**
 * Setup routine after the welcome: life map → "Make it yours" → first session with the coach.
 * While it runs, the first tab is "Setup"; once the first session has produced a Vision Profile,
 * that tab becomes "Today" and setup moves into Settings (the ⚙ gear on every tab).
 */
export type SetupStepKey = 'lifeMap' | 'influences' | 'session';

export interface SetupStep {
  key: SetupStepKey;
  title: string;
  detail: string;
  done: boolean;
}

type SetupData = Pick<AppData, 'lifeMaps' | 'influences' | 'profile'>;

export function setupSteps(data: SetupData): SetupStep[] {
  return [
    {
      key: 'lifeMap',
      title: 'Map your life',
      detail: 'Rate every part of your life in about two minutes, and choose where you want change.',
      done: data.lifeMaps.length > 0,
    },
    {
      key: 'influences',
      title: 'Make it yours',
      detail: 'Tell your coach who you already learn from, and how you like to be coached.',
      done: data.influences !== null,
    },
    {
      key: 'session',
      title: 'Meet your coach',
      detail: 'A relaxed chat, at your own pace, about what matters most to you. You’ll leave with your vision and your first tiny habits.',
      done: data.profile !== null,
    },
  ];
}

export function nextSetupStep(data: SetupData): SetupStep | null {
  return setupSteps(data).find((s) => !s.done) ?? null;
}

export function isSetupComplete(data: Pick<SetupData, 'profile'>): boolean {
  return data.profile !== null;
}
