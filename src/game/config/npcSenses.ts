import type { NpcId } from '../characters/npc/types';

/** How sure somebody is that the player is there, from the least to the most. */
export const AWARENESS_LEVELS = ['UNAWARE', 'SUSPICIOUS', 'ALERT', 'FULLY_AWARE'] as const;
export type AwarenessLevel = (typeof AWARENESS_LEVELS)[number];

/** The most awareness there is. */
export const FULL = 100;

/** How somebody notices the player. Lengths in units, times in seconds, awareness from 0 to 100. */
export interface SensesConfig {
  /** How far they see while they stand about or walk. */
  range: number;
  /** The same in every other state: whoever is alarmed looks farther. */
  alertRange: number;
  /** Nearer than this they notice the player on every side, but not through a wall. */
  closeRange: number;
  /** Nobody ever sees farther than this. */
  maxRange: number;
  /** From side to side, in degrees. */
  fov: number;
  /** Awareness gained in a second of seeing the player just outside closeRange. */
  rise: number;
  /** Multiplies that within closeRange, */
  closeRise: number;
  /** and at the end of the range. In between it changes evenly. */
  farRise: number;
  /** Awareness lost in a second without seeing the player. */
  fall: number;
  /** Where the levels begin. Below the first one is UNAWARE. */
  levels: Readonly<Record<Exclude<AwarenessLevel, 'UNAWARE'>, number>>;
  /** AWARENESS_INCREASED is told each time awareness has passed another multiple of this. */
  noteEvery: number;
  /** Between two looks, with the player near. */
  interval: number;
  /** The longest between two looks, with the player far away. */
  farInterval: number;
}

export const NPC_SENSES: Readonly<SensesConfig> = {
  range: 15,
  alertRange: 20,
  closeRange: 2.6,
  maxRange: 24,
  fov: 110,
  rise: 60,
  closeRise: 2,
  farRise: 0.5,
  fall: 14,
  levels: { SUSPICIOUS: 21, ALERT: 51, FULLY_AWARE: 81 },
  noteEvery: 10,
  interval: 0.15,
  farInterval: 0.8,
};

/** What is different about each character. */
export const SENSES_OF: Readonly<Record<NpcId, Partial<SensesConfig>>> = {
  // Always expects the worst, and does not forget it.
  nervous: { range: 17, alertRange: 22, fov: 120, rise: 85, fall: 9 },
  // Busy with himself.
  overconfident: { range: 13, fov: 105, rise: 42, fall: 20 },
  lazy: { range: 12, alertRange: 15, fov: 100, rise: 30, fall: 18 },
  dramatic: { rise: 75, fall: 11 },
  // Sees it, wonders what it was, forgets it.
  confused: { range: 14, fov: 100, rise: 45, fall: 24 },
  runner: { range: 18, alertRange: 24, fov: 115, rise: 65 },
};

const AMOUNTS = [
  ...['range', 'alertRange', 'closeRange', 'maxRange', 'fov', 'rise', 'closeRise', 'farRise'],
  ...['fall', 'interval', 'farInterval'],
] as readonly Exclude<keyof SensesConfig, 'levels' | 'noteEvery'>[];

/** The usual senses with changes, the later ones on top. Throws when they make no sense. */
export function sensesConfig(...changes: (Partial<SensesConfig> | undefined)[]): SensesConfig {
  const c = changes.reduce<SensesConfig>((all, more) => ({ ...all, ...more }), NPC_SENSES);
  const { SUSPICIOUS, ALERT, FULLY_AWARE } = c.levels;
  const wrong = [
    ...AMOUNTS.map((key) => !(c[key] >= 0) && `${key} is no amount`),
    c.fov > 360 && 'fov is more than all round',
    Math.max(c.range, c.closeRange) > c.maxRange && 'maxRange is below range or closeRange',
    c.interval > c.farInterval && 'farInterval is below interval',
    !(c.noteEvery > 0) && 'noteEvery is not above 0',
    !(0 < SUSPICIOUS && SUSPICIOUS < ALERT && ALERT < FULLY_AWARE && FULLY_AWARE <= FULL) &&
      `levels do not rise from 0 to ${FULL}`,
  ].filter((problem) => problem !== false);
  if (wrong.length) throw new Error(`Senses cannot be set up like this: ${wrong.join(', ')}.`);
  return c;
}
