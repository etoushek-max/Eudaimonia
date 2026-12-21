// Local notifications on the phone (work in Expo Go and in builds). Reminders are planned in
// reminders.ts; this file only talks to the operating system.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Reminder } from './reminders';

export const notificationsSupported = true;

const CHANNEL = 'reminders';

/** Done / Later / Skip buttons on the accountability partner's nudges (server: src/server/push.ts). */
export const COMMITMENT_CATEGORY = 'commitment';
export type CommitmentReply = 'done' | 'later' | 'skip';
const REPLIES: readonly CommitmentReply[] = ['done', 'later', 'skip'];

export interface CommitmentAction {
  reply: CommitmentReply;
  /** 'habit:<id>:<date>' or 'plan:<id>' */
  commitment: string;
  kind: 'habit' | 'plan';
  id: string;
  date: string;
}

let categoryReady: Promise<unknown> | null = null;
function ensureCategory() {
  categoryReady ??= Notifications.setNotificationCategoryAsync(COMMITMENT_CATEGORY, [
    // Done and Skip open the app for a moment so the log (and its sync) is updated reliably.
    { identifier: 'done', buttonTitle: 'Done ✓', options: { opensAppToForeground: true } },
    { identifier: 'later', buttonTitle: 'Later (30 min)', options: { opensAppToForeground: false } },
    { identifier: 'skip', buttonTitle: 'Skip today', options: { opensAppToForeground: true } },
  ]).catch((e) => {
    categoryReady = null;
    console.warn('Could not set notification buttons', e);
  });
  return categoryReady;
}

/** This phone's Expo push token, so the server can nudge it. Null in simulators or without permission. */
export async function getPushToken(): Promise<string | null> {
  if (!Device.isDevice || !(await notificationsAllowed())) return null;
  await ensureChannel();
  await ensureCategory();
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return data;
  } catch (e) {
    // No network, or Expo Go on Android (no remote push there since SDK 53): local reminders still work.
    console.warn('No push token', e);
    return null;
  }
}

// Button presses, queued until the app is ready to handle them (a press can launch the app).
const pending: CommitmentAction[] = [];
const actionListeners = new Set<(a: CommitmentAction) => void>();

/** Listen for Done / Later / Skip. Presses that came before anyone listened are delivered now. */
export function onCommitmentAction(listener: (a: CommitmentAction) => void): () => void {
  actionListeners.add(listener);
  pending.splice(0).forEach(listener);
  return () => actionListeners.delete(listener);
}

function toAction(response: Notifications.NotificationResponse): CommitmentAction | null {
  const reply = response.actionIdentifier as CommitmentReply;
  if (!REPLIES.includes(reply)) return null;
  const d = response.notification.request.content.data ?? {};
  const { commitment, kind, id, date } = d as Record<string, unknown>;
  if (typeof commitment !== 'string' || (kind !== 'habit' && kind !== 'plan') || typeof id !== 'string') return null;
  return { reply, commitment, kind, id, date: typeof date === 'string' ? date : '' };
}

// Show reminders even when the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureChannel() {
  // Android 13+ only shows the permission prompt once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders and check-ins',
      importance: AndroidImportance.DEFAULT,
    });
  }
}

export async function notificationsAllowed(): Promise<boolean> {
  const { granted } = await Notifications.getPermissionsAsync();
  return granted;
}

/** Asks the phone for permission (once; after a "no", the user changes it in the phone's settings). */
export async function requestNotifications(): Promise<boolean> {
  await ensureChannel();
  if (await notificationsAllowed()) return true;
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

/** Replace every scheduled reminder with these. */
export async function scheduleReminders(reminders: Reminder[]): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (reminders.length === 0 || !(await notificationsAllowed())) return 0;
  await ensureChannel();
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { url: r.url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
  return reminders.length;
}

/**
 * A test notification in 5 seconds, so they can check notifications work on this phone.
 * Returns false when notifications aren't allowed.
 */
export async function sendTestNotification(): Promise<boolean> {
  if (!(await requestNotifications())) return false;
  await ensureCategory();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Theo',
      body: 'This is how my reminders will look. Lock your phone to see it arrive.',
      data: { url: '/' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
  return true;
}

export async function cancelReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// The same press can arrive twice (listener + last response at launch).
const handled = new Set<string>();

function open(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  const action = toAction(response);
  if (action) {
    const once = `${response.notification.request.identifier}|${action.reply}`;
    if (!handled.has(once)) {
      handled.add(once);
      if (actionListeners.size) actionListeners.forEach((l) => l(action));
      else pending.push(action);
    }
    Notifications.clearLastNotificationResponse();
    if (action.reply === 'later') return;
  }
  const url = response?.notification.request.content.data?.url;
  // Only our own in-app routes.
  if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
    Notifications.clearLastNotificationResponse();
    try {
      router.push(url as Href);
    } catch (e) {
      // Not ready yet (e.g. still on the welcome screen); the app opens where it would anyway.
      console.warn('Could not open reminder link', e);
    }
  }
}

/** Tapping a reminder opens the right screen (also when the tap launched the app). */
export function useReminderTaps(ready: boolean) {
  useEffect(() => {
    ensureCategory();
  }, []);
  useEffect(() => {
    if (!ready) return;
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
}
