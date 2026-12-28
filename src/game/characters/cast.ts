import type { ClipName } from './clips';

export type CharacterKind = 'player' | 'neta' | 'chamcha' | 'chakhor' | 'mic' | 'selfie' | 'guard';

export interface CastMember {
  /** Shown under the figure and in the news. */
  name: string;
  /** The running clip. */
  gait: ClipName;
  /** The share of npc_speed. */
  pace: number;
  /** Leg length: how high the hips stand. */
  leg: number;
  /** Voice pitch factor. */
  voice: number;
  /** Runs in zigzags. */
  zigzag?: boolean;
  /** Speech bubble colour. */
  bubble?: string;
}

export const CAST: Record<CharacterKind, CastMember> = {
  player: { name: 'ঝাড়ু ভাই', gait: 'run', pace: 1, leg: 0.5, voice: 1 },
  neta: { name: 'পাতি নেতা', gait: 'waddle', pace: 0.93, leg: 0.42, voice: 0.7, bubble: '#e6d2ff' },
  chamcha: { name: 'চামচা', gait: 'flail', pace: 1.02, leg: 0.66, voice: 1.45, bubble: '#ffd0e2' },
  chakhor: { name: 'চা-খোর', gait: 'hop', pace: 0.97, leg: 0.4, voice: 0.95, bubble: '#ffe0b0' },
  mic: { name: 'মাইক ভাই', gait: 'stomp', pace: 1.0, leg: 0.36, voice: 0.85, zigzag: true, bubble: '#bdf0f2' },
  selfie: { name: 'সেলফি ভাই', gait: 'sprint', pace: 1.12, leg: 0.6, voice: 1.2, bubble: '#ffc9c4' },
  // Appears in random events only.
  guard: { name: 'গেটকিপার', gait: 'stomp', pace: 1, leg: 0.5, voice: 0.55, bubble: '#f3e29a' },
};

export const CHARACTER_KINDS = Object.keys(CAST) as CharacterKind[];
