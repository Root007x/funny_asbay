import type { Face } from '../faces';
import type { NpcMood, NpcState } from './types';

/** Milder than the faces of the simple figures: here the mouth already has its own shape, and some wear glasses. */
export const NPC_FACES: Readonly<Record<NpcMood, Face>> = {
  plain: [1, 1, 1, 1, 0, 0, 0],
  worried: [1.08, 0.85, 1.05, 0.95, 0.03, -0.15, 0],
  terrified: [1.16, 0.62, 1.12, 1.2, 0.06, -0.3, 0],
  smug: [0.94, 1.05, 1.05, 0.95, 0, 0.06, 0.05],
  sleepy: [0.9, 1, 0.85, 0.8, 0, -0.06, 0],
  theatrical: [1.1, 1.05, 1.1, 1.12, 0.03, -0.25, 0],
  puzzled: [1.04, 0.9, 0.9, 0.95, 0.02, 0, 0.06],
  eager: [1.04, 1.1, 1.1, 0.95, 0.02, 0.08, 0],
  startled: [1.2, 0.78, 0.78, 1.25, 0.08, -0.06, 0],
  relieved: [0.9, 1.08, 1.14, 0.88, 0.03, -0.12, 0],
};

/** The face that goes with a state. In the others everybody wears their own. */
export const MOOD_OF: Partial<Record<NpcState, NpcMood>> = {
  PANIC: 'terrified',
  LOOK_BACK: 'worried',
  REACTION: 'terrified',
  HIDE: 'worried',
};

/** What somebody can show when there is a reason. `label` is for players, should it ever be written anywhere. */
export const NPC_EXPRESSIONS = {
  FRIGHTENED: { label: 'ভয় পাওয়া', mood: 'terrified' },
  SURPRISED: { label: 'অবাক', mood: 'startled' },
  CONFUSED: { label: 'বিভ্রান্ত', mood: 'puzzled' },
  CONFIDENT: { label: 'আত্মবিশ্বাসী', mood: 'smug' },
  DRAMATIC: { label: 'নাটকীয়', mood: 'theatrical' },
  RELIEVED: { label: 'স্বস্তি', mood: 'relieved' },
} as const satisfies Record<string, { label: string; mood: NpcMood }>;

export type NpcExpression = keyof typeof NPC_EXPRESSIONS;
export const EXPRESSION_NAMES = Object.keys(NPC_EXPRESSIONS) as readonly NpcExpression[];
