// The web version has no reminders: browsers only notify while the page is open.
import type { Reminder } from './reminders';

export const notificationsSupported = false;

export async function notificationsAllowed(): Promise<boolean> {
  return false;
}

export async function requestNotifications(): Promise<boolean> {
  return false;
}

export async function scheduleReminders(_reminders: Reminder[]): Promise<number> {
  return 0;
}

export async function cancelReminders(): Promise<void> {}

export function useReminderTaps(_ready: boolean) {}

export const COMMITMENT_CATEGORY = 'commitment';
export type CommitmentReply = 'done' | 'later' | 'skip';
export interface CommitmentAction {
  reply: CommitmentReply;
  commitment: string;
  kind: 'habit' | 'plan';
  id: string;
  date: string;
}

export async function getPushToken(): Promise<string | null> {
  return null;
}

export function onCommitmentAction(_listener: (a: CommitmentAction) => void): () => void {
  return () => undefined;
}

export async function sendTestNotification(): Promise<boolean> {
  return false;
}
