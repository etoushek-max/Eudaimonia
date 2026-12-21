// Read the phone's own calendar (Google, iCloud, Outlook… as set up on the phone) so the Week view can
// show real events next to habits and plans. Needs a development build: expo-calendar isn't in Expo Go,
// so it's loaded lazily and any failure just means "not available".
import { dateKey } from './dates';
import { fromKey } from './week';

export interface PhoneEvent {
  id: string;
  title: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:MM", or "" for all-day events. */
  time: string;
  allDay: boolean;
}

export type PhoneCalendar = { status: 'ok'; events: PhoneEvent[] } | { status: 'denied' | 'unavailable' };

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Events on the given days (oldest key first). `ask` shows the permission prompt if needed. */
export async function phoneEvents(keys: string[], ask: boolean): Promise<PhoneCalendar> {
  let Calendar: typeof import('expo-calendar');
  try {
    Calendar = await import('expo-calendar');
  } catch {
    return { status: 'unavailable' };
  }
  try {
    const current = await Calendar.getCalendarPermissions();
    const perm = current.granted || !ask ? current : await Calendar.requestCalendarPermissions();
    if (!perm.granted) return { status: 'denied' };
    const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
    if (!calendars.length) return { status: 'ok', events: [] };
    const start = fromKey(keys[0]);
    const end = fromKey(keys[keys.length - 1]);
    end.setHours(23, 59, 59, 999);
    const raw = await Calendar.listEvents(calendars, start, end);
    const inRange = new Set(keys);
    const events: PhoneEvent[] = [];
    for (const e of raw) {
      const s = new Date(e.startDate);
      const f = new Date(e.endDate);
      if (Number.isNaN(s.getTime())) continue;
      if (e.allDay) {
        // An all-day event shows on each day it covers (its end is exclusive at midnight).
        for (const d = new Date(s); d < f || dateKey(d) === dateKey(s); d.setDate(d.getDate() + 1)) {
          const key = dateKey(d);
          if (inRange.has(key)) events.push({ id: `${e.id}-${key}`, title: e.title || 'Busy', date: key, time: '', allDay: true });
          if (d >= f) break;
        }
      } else {
        const key = dateKey(s);
        if (inRange.has(key)) events.push({ id: e.id, title: e.title || 'Busy', date: key, time: hhmm(s), allDay: false });
      }
    }
    return { status: 'ok', events };
  } catch {
    return { status: 'unavailable' };
  }
}
