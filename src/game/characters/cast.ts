import type { ClipName } from './clips';

export type CharacterKind =
  | 'player'
  | 'neta'
  | 'chamcha'
  | 'chakhor'
  | 'mic'
  | 'selfie'
  | 'guard'
  | 'patwari'
  | 'hasnat'
  | 'jamaat'
  | 'apa'
  | 'fakhrul'
  | 'chatro'
  | 'jubo'
  | 'abba'
  | 'amma'
  | 'khoka';

export interface CastMember {
  /** Shown under the figure and in the news. */
  name: string;
  /** The running clip. */
  gait: ClipName;
  /** The share of npc_speed. */
  pace: number;
  /** Leg length: how high the hips stand. */
  leg: number;
  /** Broom hits it takes to knock them down; 0: cannot be caught. */
  hits: number;
  /** Voice pitch factor. */
  voice: number;
  /** Runs in zigzags. */
  zigzag?: boolean;
  /** Speech bubble colour. */
  bubble?: string;
  /** The name stands over the head. */
  tagged?: boolean;
  /** A big name: hides far off, comes out alone and is worth more. */
  famous?: boolean;
}

export const CAST: Record<CharacterKind, CastMember> = {
  player: { name: 'তারেক জিয়া', gait: 'run', pace: 1, leg: 0.5, hits: 0, voice: 1 },
  neta: {
    name: 'ওবায়দুল কাদের',
    gait: 'waddle',
    pace: 0.93,
    leg: 0.42,
    hits: 4,
    voice: 0.7,
    bubble: '#e6d2ff',
    tagged: true,
    famous: true,
  },
  chamcha: {
    name: 'হাছান মাহমুদ',
    gait: 'flail',
    pace: 1.02,
    leg: 0.66,
    hits: 3,
    voice: 1.45,
    bubble: '#ffd0e2',
    tagged: true,
    famous: true,
  },
  chakhor: {
    name: 'আসাদুজ্জামান',
    gait: 'hop',
    pace: 0.97,
    leg: 0.4,
    hits: 4,
    voice: 0.95,
    bubble: '#ffe0b0',
    tagged: true,
    famous: true,
  },
  mic: {
    name: 'শামীম ওসমান',
    gait: 'stomp',
    pace: 1.0,
    leg: 0.36,
    hits: 3,
    voice: 0.85,
    zigzag: true,
    bubble: '#bdf0f2',
    tagged: true,
    famous: true,
  },
  selfie: {
    name: 'আরাফাত',
    gait: 'sprint',
    pace: 1.12,
    leg: 0.6,
    hits: 3,
    voice: 1.2,
    bubble: '#ffc9c4',
    tagged: true,
    famous: true,
  },
  // The small fry of the league: everywhere, and soon caught.
  chatro: {
    name: 'ছাত্রলীগ',
    gait: 'sprint',
    pace: 0.88,
    leg: 0.55,
    hits: 2,
    voice: 1.3,
    bubble: '#ffdfb8',
    tagged: true,
  },
  jubo: { name: 'যুবলীগ', gait: 'waddle', pace: 0.86, leg: 0.48, hits: 2, voice: 0.95, bubble: '#ffd2c2', tagged: true },
  // Appears in random events only.
  guard: { name: 'গেটকিপার', gait: 'stomp', pace: 1, leg: 0.5, hits: 0, voice: 0.55, bubble: '#f3e29a' },
  // The speakers on their stages, and the lady beyond the border.
  patwari: { name: 'পাটওয়ারী', gait: 'run', pace: 1, leg: 0.55, hits: 0, voice: 1, bubble: '#c9f2c7', tagged: true },
  hasnat: { name: 'হাসনাত', gait: 'run', pace: 1, leg: 0.6, hits: 0, voice: 1.05, bubble: '#c9e4ff', tagged: true },
  jamaat: { name: 'ডা. শফিকুর', gait: 'run', pace: 1, leg: 0.52, hits: 0, voice: 0.9, bubble: '#e4f7d2', tagged: true },
  fakhrul: { name: 'মির্জা ফখরুল', gait: 'run', pace: 1, leg: 0.6, hits: 0, voice: 0.9, bubble: '#d8f0dc', tagged: true },
  // Families the hero hands a card to.
  abba: { name: 'আব্বা', gait: 'run', pace: 1, leg: 0.55, hits: 0, voice: 0.9 },
  amma: { name: 'আম্মা', gait: 'run', pace: 1, leg: 0.5, hits: 0, voice: 1.3 },
  khoka: { name: 'খোকা', gait: 'run', pace: 1, leg: 0.45, hits: 0, voice: 1.6 },
  apa: { name: 'শেখ হাসিনা', gait: 'run', pace: 1, leg: 0.42, hits: 0, voice: 1, bubble: '#ffd9e6', tagged: true },
};

export const CHARACTER_KINDS = Object.keys(CAST) as CharacterKind[];
