// Free vs Pro. Pro isn't for sale yet: Settings shows a mock "Upgrade to Pro" that says it's coming.
// The free limits are enforced by code (reminders) and by Theo's rules (goal areas).

/** Life areas a free user can set habits or goals in at once. */
export const FREE_GOAL_AREAS = 2;
/** Most reminders a free user gets in one day. */
export const FREE_REMINDERS_PER_DAY = 4;

export const PRO_PERKS = [
  'Habits and goals in every area of your life, not just two',
  'More reminders from Theo each day',
] as const;
