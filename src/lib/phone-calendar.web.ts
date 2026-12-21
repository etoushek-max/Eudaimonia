// Web: no phone calendar.
export interface PhoneEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  allDay: boolean;
}

export type PhoneCalendar = { status: 'ok'; events: PhoneEvent[] } | { status: 'denied' | 'unavailable' };

export async function phoneEvents(_keys: string[], _ask: boolean): Promise<PhoneCalendar> {
  return { status: 'unavailable' };
}
