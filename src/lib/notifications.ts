// Local notifications on the phone (work in Expo Go and in builds). Reminders are planned in
// reminders.ts; this file only talks to the operating system.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Reminder } from './reminders';

export const notificationsSupported = true;

const CHANNEL = 'reminders';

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

export async function cancelReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

function open(response: Notifications.NotificationResponse | null) {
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
    if (!ready) return;
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
}
