import { AREAS, type Area, type ChatMessage, type Habit } from './types';
import { parseDays } from './week';

// Fenced (as the instructions ask), or unfenced (as GPT-5 mini usually writes it): from the heading
// to the next top-level "# " block (Choices, Week plan, Pulse) or the end of the message.
const PROFILE_BLOCK = /```[a-z]*\s*\n(# Vision Profile[\s\S]*?)```/;
const BARE_PROFILE = /(?:^|\n)[ \t]*(# Vision Profile[^\n]*(?:\n(?![ \t]*# )[^\n]*)*)/;
const findProfile = (text: string) => text.match(PROFILE_BLOCK) ?? text.match(BARE_PROFILE);

/** Pull a Vision Profile out of a coach reply, if it contains one. */
export function extractProfile(text: string): string | null {
  const match = findProfile(text);
  return match ? match[1].trim() : null;
}

/** The reply with any Vision Profile block removed, for the chat view. */
export function withoutProfile(text: string): { text: string; hadProfile: boolean } {
  const match = findProfile(text);
  return { text: (match ? text.replace(match[0], '') : text).trim(), hadProfile: !!match };
}

/** Text of a message, ignoring thinking and other non-text blocks. */
export function messageText(message: ChatMessage): string {
  if (!message.content) return '';
  if (typeof message.content === 'string') return message.content;
  return message.content
    .map((b) => (b.type === 'text' ? b.text : ''))
    .filter(Boolean)
    .join('\n\n');
}

function section(profile: string, heading: string): string {
  const start = profile.indexOf(`## ${heading}`);
  if (start === -1) return '';
  const rest = profile.slice(start + heading.length + 3);
  const next = rest.search(/\n## /);
  return next === -1 ? rest : rest.slice(0, next);
}

function toArea(value: string): Area {
  const v = value.trim().toLowerCase();
  return AREAS.find((a) => a.toLowerCase() === v) ?? (v.startsWith('time') ? 'Time & attention' : 'Other');
}

function toTime(value: string): string {
  const m = value.match(/(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const h = Math.min(23, Number(m[1]));
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

/** Read the "Active habits" table. Expects: Habit | Area | Time | When | Tiny | Obstacle | Next step (optional). */
export function parseHabits(profile: string): Omit<Habit, 'id' | 'createdAt'>[] {
  const rows = section(profile, 'Active habits')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'))
    .map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));

  return rows
    .filter((cells) => cells.length >= 2 && !/^-+$/.test(cells[0].replace(/:/g, '')))
    .filter((cells) => cells[0].toLowerCase() !== 'habit' && cells[0] !== '')
    .slice(0, 3)
    .map((cells) => {
      const sixCol = cells.length >= 6;
      const days = sixCol ? parseDays(cells[2]) : undefined;
      return {
        name: cells[0],
        area: sixCol ? toArea(cells[1]) : 'Other',
        time: sixCol ? toTime(cells[2]) : '',
        ...(days ? { days } : {}),
        when: sixCol ? cells[3] : (cells[1] ?? ''),
        tiny: sixCol ? cells[4] : (cells[2] ?? ''),
        obstacle: sixCol ? cells[5] : (cells[3] ?? ''),
        ...(cells.length >= 7 && cells[6] ? { nextStep: cells[6] } : {}),
      };
    });
}

/** "- Body: a trail at dawn..." lines from the Vision picture section. */
export function parseVisionPicture(profile: string): { area: string; scene: string }[] {
  return section(profile, 'Vision picture')
    .split('\n')
    .map((l) => l.trim().match(/^[-*]\s*([^:]+):\s*(.+)$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ area: m[1].trim(), scene: m[2].trim() }));
}

// ── The vision as the Me tab shows it ─────────────────────────────────────────────────────────

export type VisionItem =
  | { kind: 'title' | 'section' | 'sub' | 'text' | 'bullet'; text: string }
  | { kind: 'habit'; name: string; details: string };

/**
 * Sections written for Theo, not for reading: his notes, the pulse numbers (they live on Progress)
 * and the coaching style (in Settings).
 */
const COACH_ONLY = /^(coach notes|flourishing pulse|coaching style)/i;

/** Friendlier names for the sections that are shown. */
const RENAME: [RegExp, string][] = [
  [/^my eudaimonia/i, 'In my words'],
  [/^areas/i, 'What I’m working towards'],
  [/^vision picture/i, 'What it will look like'],
  [/^active habits/i, 'My habits'],
];

/** Turn the Vision Profile's simple markdown (headings, bullets) into display items, minus Theo's own sections. */
export function visionItems(profile: string): VisionItem[] {
  const items: VisionItem[] = [];
  let headerSeen = false;
  let hidden = false;
  for (const raw of profile.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      const heading = line.slice(3).trim();
      hidden = COACH_ONLY.test(heading);
      if (hidden) continue;
      headerSeen = false;
      items.push({ kind: 'section', text: (RENAME.find(([re]) => re.test(heading))?.[1] ?? heading).toUpperCase() });
      continue;
    }
    if (line.startsWith('# ')) {
      hidden = false;
      continue; // "Vision Profile — Ethan": the card already says whose vision it is.
    }
    if (hidden || /^last updated:/i.test(line)) continue;
    if (line.startsWith('### ')) items.push({ kind: 'sub', text: line.slice(4) });
    else if (line.startsWith('|')) {
      const cells = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-*:?$/.test(c))) continue;
      if (!headerSeen) {
        headerSeen = true;
        continue;
      }
      // Habit | Area | Time | When / where | Tiny | Obstacle | Next step: just the habit and its plan.
      const [name, , , when = ''] = cells;
      items.push({ kind: 'habit', name, details: cells.length >= 6 ? when : (cells[1] ?? '') });
    } else if (/^[-*] /.test(line)) {
      items.push({ kind: 'bullet', text: line.slice(2).replace(/\(5 yrs\)/i, '(5 years)') });
    }
    else items.push({ kind: 'text', text: line });
  }
  return items;
}

