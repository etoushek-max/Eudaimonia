// "Where to start": value on the first open. After the life map and the zoom-ins, each focus area
// gets the parts with the most room to grow (the one that matters most first), each with one tiny,
// safe first step they could take with Theo. Written on the device, so it's instant and free.
import { latestDetails, type AreaDetail } from './area-detail';
import type { LifeMap } from './life-map';

/** One tiny first step per part: small enough for a bad day, weight-neutral, never medical advice. */
export const STEP_IDEAS: Readonly<Record<string, string>> = {
  Sleep: 'Pick a wind-down time and put your phone to charge outside the bedroom tonight.',
  Eating: 'Add one thing you enjoy that nourishes you to one meal tomorrow.',
  Movement: 'A 10-minute walk after a meal you already eat.',
  Strength: 'Two push-ups (or wall push-ups) after brushing your teeth.',
  Energy: 'A glass of water and two minutes of daylight first thing.',
  'Body image': 'Each evening, name one thing your body let you do today.',
  'Health & pain': 'Book the check-up or appointment you’ve been putting off.',
  Mood: 'Write down one good moment from today before bed.',
  Stress: 'Three slow breaths before you open your messages.',
  Worry: 'Give worries a 10-minute slot: write them down, then close the notebook.',
  'Self-talk': 'When you catch a harsh thought, ask what you’d say to a friend.',
  'Asking for help': 'Text one person how you’re really doing this week.',
  Partner: 'Ten phone-free minutes together, asking about their day.',
  Family: 'Send one family member a message just to say hi.',
  Friends: 'Message one friend to set a time to meet.',
  Community: 'Find one group or club near you and note when it meets.',
  Screens: 'Move your most-scrolled app off your home screen.',
  Focus: 'One 25-minute block on what matters, phone in another room.',
  'Work hours': 'Pick a finish time and a small ritual that ends your work day.',
  'Free time': 'Put one hour for yourself in the calendar this week.',
  'Enjoying the work': 'Notice which part of work gave you energy today, and do a little more of it.',
  Skills: 'Spend 15 minutes on one skill you want to be known for.',
  Direction: 'Write three lines on where you’d like to be in two years.',
  Recognition: 'Share one thing you did well this week with your manager or team.',
  'Work relationships': 'Ask one colleague how their week is going, and listen.',
  Spending: 'Look at last week’s spending and circle what you’re glad you bought.',
  Saving: 'Set up a small automatic transfer on payday.',
  Earning: 'Write down one way you could earn more, and one first step.',
  Debt: 'List what you owe in one place: amount, rate, due date.',
  'Money worry': 'Give money one calm 15-minute look each week, same day and time.',
  Meaning: 'Each evening, note one moment today that felt worthwhile.',
  Values: 'Name your top three values, and one way to live one of them tomorrow.',
  'Faith or practice': 'Five minutes a day for your practice, at the same time.',
  Reflection: 'Five minutes on Sunday: what went well, what to change.',
  'Helping people': 'Do one small kindness for someone today, unasked.',
  Volunteering: 'Find one place near you that needs volunteers, and note how to join.',
  Giving: 'Choose one cause you care about.',
  Mentoring: 'Offer one person a coffee and your experience.',
  Tidiness: 'Ten minutes tidying one spot that bugs you.',
  Comfort: 'Change one small thing at home that would make it nicer to be in.',
  'Nature & outdoors': 'Ten minutes outside today, in green space if you can.',
  Neighbourhood: 'Say hello to a neighbour, or visit one local place.',
  Reading: 'Ten pages before bed, instead of the phone.',
  'New skills': 'Fifteen minutes on a skill you’ve wanted to learn.',
  Curiosity: 'Look up one thing you’ve wondered about this week.',
  'Courses & study': 'Shortlist one course and when you could fit it in.',
  Fun: 'Plan one thing this week purely because it’s fun.',
  Hobbies: 'Thirty minutes this week for a hobby you’ve let slip.',
  Rest: 'One evening this week with nothing planned.',
  'Holidays & breaks': 'Put a day off, or a weekend away, in the calendar.',
};

export interface StartingStep {
  area: string;
  part: string;
  /** Their 1–10 rating of the part. */
  score: number;
  idea: string;
  mostImportant: boolean;
}

export interface AreaStart {
  area: string;
  overall: number | undefined;
  /** Not zoomed into yet: offer that first. */
  zoomed: boolean;
  steps: StartingStep[];
}

/**
 * For each focus area: up to `perArea` parts with room to grow, the one that matters most first,
 * then the lowest. Parts rated 9–10 are left out (they're already close to their potential).
 */
export function startingSteps(map: LifeMap | null | undefined, details: AreaDetail[], perArea = 2): AreaStart[] {
  if (!map) return [];
  const latest = latestDetails(details);
  return map.focus.map((area) => {
    const d = latest.get(area);
    if (!d) return { area, overall: map.scores[area], zoomed: false, steps: [] };
    const steps = Object.entries(d.scores)
      .filter(([, score]) => score <= 8)
      .sort(([a, x], [b, y]) => Number(b === d.mostImportant) - Number(a === d.mostImportant) || x - y)
      .slice(0, perArea)
      .map(([part, score]) => ({
        area,
        part,
        score,
        mostImportant: part === d.mostImportant,
        idea: STEP_IDEAS[part] ?? `Ask Theo for one small step on ${part.toLowerCase()}.`,
      }));
    return { area, overall: map.scores[area], zoomed: true, steps };
  });
}

/** What the coach is asked when they tap a step: work on this part, starting from this idea. */
export function stepPrompt(s: StartingStep): string {
  return `I'd like to start on ${s.part.toLowerCase()} in ${s.area} (I rated it ${s.score}/10). Maybe something like: ${s.idea}`;
}
