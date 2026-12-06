// What the philosopher guide says while someone builds their life map. Plain content, no UI.
// He is an original character (not a real philosopher), so he can talk *about* Aristotle and the Greeks.

export const GUIDE_NAME = 'Theo';

/** A short reaction when they pick one of our areas. */
const AREA_LINES: Record<string, string> = {
  Body: 'The body carries you everywhere you will ever go. Wise to care for it.',
  'Mental health': 'A calm mind is the soil everything else grows in.',
  Relationships: 'Aristotle thought friendship was one of the greatest goods. I agree with him.',
  'Time & attention': 'Where your attention goes, your life follows. Pick all the areas that are important to you.',
  Career: 'Good work, done well, is one way of becoming yourself.',
  Money: 'Money is a tool. Better that you hold it than it holds you.',
  'Purpose & spirituality': 'Meaning. Ah, the question under all the other questions.',
  'Contribution & service': 'We flourish most when we help others flourish.',
  'Home & environment': 'The places we live shape the people we become.',
  'Learning & growth': 'A curious mind never grows old.',
  'Play & rest': 'The Greeks called leisure scholē. It is where your word "school" comes from. Rest is serious business.',
};

export function guideIntro(retake: boolean): string {
  return retake
    ? 'Welcome back, friend. Let us see how your life looks now. Keep the areas that still matter to you, and add or drop any.'
    : `Welcome, friend. I am ${GUIDE_NAME}. Long ago, Aristotle called the good life eudaimonia: becoming fully who you are. Let us sketch yours. First, tap the parts of life you care about.`;
}

export function guidePicked(area: string, custom: boolean): string {
  if (custom) return `“${area}.” Your own. Only you know what your life is made of.`;
  return AREA_LINES[area] ?? 'A good choice.';
}

export const GUIDE_DROPPED = 'Fair enough. Only what truly matters belongs here.';
export const GUIDE_TOO_FEW = 'Choose at least 3, so we can see the shape of things.';
export const GUIDE_MAX_CUSTOM = 'Three of your own is plenty for now. You can change them later.';

export const GUIDE_RATE_INTRO =
  'Now, picture yourself at your fullest in each area: that is a 10. Where are you today? No wrong answers, only honest ones.';

export function guideAsk(area: string): string {
  return `${area}. If 10 is you at your best, where are you now?`;
}

/** A gentle reaction to where they put themselves (1–10, 10 = their full potential). */
export function guideReact(score: number): string {
  if (score >= 9) return 'Close to your best. Something to protect.';
  if (score >= 6) return 'Solid ground, with room to grow.';
  if (score >= 3) return 'Plenty of room there. That is a horizon, not a failing.';
  return 'A long way from where you could be. Saying so honestly is where change begins.';
}

export const GUIDE_WHEEL_DONE =
  'Look at your wheel. The colour is where you are. The light beyond it, out to the dotted edge, is your room for growth.';

export const GUIDE_FOCUS = 'Which one would make the biggest difference in your life to improve?';

const GUIDE_PERSONAL = 'I will use this to give you the most personalised coaching I can.';

export function guideWhy(retake: boolean): string {
  return retake
    ? `Tell me: what keeps you coming back to this work? ${GUIDE_PERSONAL}`
    : `What brought you here today? ${GUIDE_PERSONAL}`;
}
