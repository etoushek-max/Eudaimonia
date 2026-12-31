/**
 * The app's look: bright and warm, like a sunlit therapist's office — cream walls, soft
 * peach cushions, terracotta and sunshine accents, warm brown text instead of black.
 * There is one light palette on purpose; the app does not follow the phone's dark mode.
 * Text colours meet WCAG AA (4.5:1) on `background` and `backgroundSelected`.
 */

import '@/global.css';

import { Platform } from 'react-native';

const Warm = {
  /** Warm cocoa brown — softer than black. */
  text: '#3B2A25',
  /** Cream, like a sunlit wall. */
  background: '#FFF8F0',
  /** Cards and inputs. */
  backgroundElement: '#FFFFFF',
  /** Soft peach for selected and secondary surfaces. */
  backgroundSelected: '#FDE8D7',
  textSecondary: '#76605A',
  /** Terracotta: buttons, links, highlights. */
  accent: '#C4522F',
  /** Deeper terracotta for a selected control under the pointer. */
  accentHover: '#A8432A',
  /** Deeper peach for an unselected control under the pointer. */
  selectedHover: '#FAD4B8',
  onAccent: '#FFFFFF',
  /** Pale apricot tint for gentle highlights. */
  accentSoft: '#FFE9DC',
  /** Sunshine yellow for celebration touches. */
  sun: '#F6B93B',
  /** Sage green for things done. */
  sage: '#6E9F7F',
  danger: '#B23A48',
  sketch: '#F1E0D2',
  /** Hairline border around cards. */
  border: '#F3E1D3',
} as const;

export const Colors = { light: Warm } as const;

/** Soft, warm-tinted shadows (cross-platform `boxShadow`). */
export const Shadows = {
  card: '0px 6px 20px rgba(196, 120, 90, 0.10)',
  button: '0px 4px 12px rgba(196, 82, 47, 0.25)',
  raised: '0px 12px 32px rgba(120, 70, 50, 0.18)',
} as const;

/** Rounded font family loaded in `src/app/_layout.tsx`; use with `fontWeight`. */
export const BodyFont = 'Nunito';

/** Full-colour tone for each life area's vision panel. */
export const AreaColors: Record<string, string> = {
  Body: '#E07A5F',
  'Time & attention': '#3D8BD9',
  Relationships: '#E0A526',
  'Mental health': '#4F9D8F',
  Career: '#5B6BB5',
  Money: '#5E9C4B',
  'Purpose & spirituality': '#B0568F',
  'Contribution & service': '#C9503F',
  'Home & environment': '#A9793F',
  'Learning & growth': '#2F9FB8',
  'Play & rest': '#E58A2B',
  Other: '#8A6FD6',
};

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
