import type { CoverType } from '../world/cover/CoverRegistry';

/** What makes a hiding place out of something that stands in the street. Lengths in units. */
export interface CoverConfig {
  /** What may be a cover, and how many can hide behind one. Whatever is not here never is: poles, trees, the cow. */
  capacity: Readonly<Partial<Record<CoverType, number>>>;
  /** Nothing with a longest side below this. */
  minLength: number;
  /** Nor anything lower: a crouching face is just below. The hair may show. */
  minHeight: number;
  /** From the wall to the middle of the body. Crouching, the farthest leans 1.22 forward with the hair. */
  gap: number;
  /** Between two places along the same side, about; and the least between any two, whatever they are behind. */
  spacing: number;
  apart: number;
  /** From the end of the cover to the middle of the body beside it. */
  inset: number;
  /** Kept from places that belong to the chase. */
  clear: number;
}

export const COVER: Readonly<CoverConfig> = {
  capacity: { vehicle: 2, stall: 2, wall: 2, building: 3, furniture: 1 },
  minLength: 1.5,
  minHeight: 1.25,
  gap: 1.25,
  spacing: 1.6,
  apart: 1.25,
  inset: 0.5,
  clear: 1.2,
};

/** How much each reason counts in the choice of a place. */
export interface HidingWeights {
  /** How short the walk is, times the `near` of the person. */
  walk: number;
  /** How far the place is from the player. */
  away: number;
  /** That it does not lie toward the player. */
  onward: number;
  /** How well the cover hides them from where the player is now. */
  shield: number;
  /** That they are there before the player could be. */
  race: number;
  /** That it is near the end of the cover, times the `open` of the person. */
  view: number;
  /** Chance. */
  whim: number;
  /** Against it: somebody is behind the same cover already. */
  crowd: number;
}

/** How everybody looks for a place, hides and is found. What differs by person is in PersonalityProfile.hiding. */
export interface HidingConfig {
  /** Whether anybody hides at all. */
  enabled: boolean;
  /** Between two searches, in seconds; and after hiding before they think of it again. */
  every: number;
  again: number;
  /** The player must be at least this far from them before they look for a place, */
  lead: number;
  /** and this far from the place. */
  playerGap: number;
  /** The least share of the body that must be behind the cover. */
  shield: number;
  /** How many places are looked at with a ray, the best first. */
  rays: number;
  weights: Readonly<HidingWeights>;
  /** On the way: give up when the player is nearer than this. */
  tooClose: number;
  /** On the way: how often they may choose another place. */
  changes: number;
  /** Whoever comes nearer than this finds them, from any side. */
  foundWithin: number;
  /** Seconds they start for when they are found, before they run. */
  startle: number;
  /** When their time is over they come out and stay, if the player is farther away than this; or else they run on. */
  coast: number;
}

export const HIDING: Readonly<HidingConfig> = {
  enabled: true,
  every: 0.6,
  again: 6,
  lead: 5,
  playerGap: 5,
  shield: 0.6,
  rays: 3,
  weights: { walk: 0.8, away: 0.35, onward: 0.5, shield: 0.4, race: 0.5, view: 0.5, whim: 0.25, crowd: 0.3 },
  tooClose: 2.6,
  changes: 1,
  foundWithin: 1.7,
  startle: 0.45,
  coast: 9,
};

const COVER_LENGTHS = ['minLength', 'minHeight', 'gap', 'spacing', 'apart'] as const;
const ABOVE_ZERO = ['every', 'rays', 'startle'] as const;
const AMOUNTS = ['again', 'lead', 'playerGap', 'tooClose', 'changes', 'foundWithin', 'coast'] as const;

/** The usual covers with some changed. Throws when nobody could hide like that. */
export function coverConfig(changes: Partial<CoverConfig> = {}): CoverConfig {
  const c = { ...COVER, ...changes };
  const wrong = [
    ...COVER_LENGTHS.map((key) => !(c[key] > 0) && `${key} is not above 0`),
    ...Object.entries(c.capacity).map(([type, most]) => !(most >= 0) && `the capacity of ${type} is no amount`),
    !(c.gap > 0.5) && 'gap leaves people inside the cover',
    !(c.inset >= 0 && c.clear >= 0) && 'inset or clear is no amount',
  ].filter((problem) => problem !== false);
  if (wrong.length) throw new Error(`Nobody can hide like this: ${wrong.join(', ')}.`);
  return c;
}

/** The usual way to hide with some of it changed. Throws when somebody could get stuck with it. */
export function hidingConfig(changes: Partial<HidingConfig> = {}): HidingConfig {
  const c = { ...HIDING, ...changes };
  const wrong = [
    ...ABOVE_ZERO.map((key) => !(c[key] > 0) && `${key} is not above 0`),
    ...AMOUNTS.map((key) => !(c[key] >= 0) && `${key} is no amount`),
    !(c.shield > 0 && c.shield <= 1) && 'shield is no share',
    c.tooClose > c.lead && 'tooClose is above lead',
    ...Object.entries(c.weights).map(([key, weight]) => !(weight >= 0) && `the weight of ${key} is no amount`),
  ].filter((problem) => problem !== false);
  if (wrong.length) throw new Error(`Nobody can hide like this: ${wrong.join(', ')}.`);
  return c;
}
