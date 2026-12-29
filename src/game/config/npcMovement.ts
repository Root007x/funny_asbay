import type { NpcId } from '../characters/npc/types';

/** How much each part of the steering counts. */
export interface SteeringWeights {
  /** To the next corner of the way. */
  seek: number;
  /** Straight away from the player, more so the nearer they are. */
  flee: number;
  /** Round what is right ahead. */
  avoid: number;
  /** Away from other people. */
  separation: number;
  /** To and fro. */
  wander: number;
}

/** How somebody moves and escapes. Lengths in units, times in seconds, angles in radians. */
export interface MovementConfig {
  /** Units a second at a run. The player walks at 8.4. */
  topSpeed: number;
  /** Units a second gained and lost in a second. */
  acceleration: number;
  braking: number;
  /** The most they turn in a second. */
  turnRate: number;
  /** How long a PANIC takes before they run. */
  panicMin: number;
  panicMax: number;
  /** The chance that they stop and wonder before a new way, from 0 to 1, and for how long. */
  hesitate: number;
  hesitateTime: number;
  /** After this long they think of another way, even if nothing is wrong with the one they are on. */
  replanMin: number;
  replanMax: number;
  /** How far away the places are that they run to. */
  reachMin: number;
  reachMax: number;
  /** This far from the player they stop running. */
  safe: number;
  /** How much it counts in the choice of a place that it lies straight away from the player, */
  straightness: number;
  /** and how much chance counts. */
  whim: number;
  /** How many places they compare. */
  candidates: number;
  /** Between two decisions where exactly to put their feet. */
  thinkEvery: number;
  /** How far they look ahead for obstacles. */
  lookAhead: number;
  /** They keep this far from others where they can. */
  room: number;
  /** Between two changes of the side they wander to. */
  wanderEvery: number;
  weights: Readonly<SteeringWeights>;
}

const WEIGHTS: Readonly<SteeringWeights> = { seek: 1, flee: 0.5, avoid: 1.1, separation: 0.9, wander: 0.15 };

export const NPC_MOVEMENT: Readonly<MovementConfig> = {
  topSpeed: 6,
  acceleration: 11,
  braking: 18,
  turnRate: 6,
  panicMin: 0.6,
  panicMax: 1,
  hesitate: 0,
  hesitateTime: 0.5,
  replanMin: 2.5,
  replanMax: 4,
  reachMin: 8,
  reachMax: 16,
  safe: 18,
  straightness: 0.8,
  whim: 0.5,
  candidates: 24,
  thinkEvery: 0.1,
  lookAhead: 2.4,
  room: 1.8,
  wanderEvery: 0.7,
  weights: WEIGHTS,
};

/** What is different about each character. */
export const MOVEMENT_OF: Readonly<Record<NpcId, Partial<MovementConfig>>> = {
  // Off at once, and never sure of the way.
  nervous: {
    ...{ topSpeed: 6.4, acceleration: 14, turnRate: 8, panicMin: 0.3, panicMax: 0.5 },
    ...{ replanMin: 0.9, replanMax: 1.7, straightness: 0.6, whim: 1.2, wanderEvery: 0.3, safe: 21 },
    weights: { ...WEIGHTS, wander: 0.4, avoid: 1.3 },
  },
  // Nobody makes him run. Then he runs, in wide curves.
  overconfident: {
    ...{ topSpeed: 5.8, acceleration: 9, turnRate: 4.2, panicMin: 1.2, panicMax: 1.8 },
    ...{ whim: 0.6, wanderEvery: 1.1, safe: 15 },
    weights: { ...WEIGHTS, wander: 0.55, separation: 0.6 },
  },
  // Has to stop for breath now and then.
  lazy: {
    ...{ topSpeed: 4.4, acceleration: 5, braking: 14, turnRate: 4.5, panicMin: 0.9, panicMax: 1.4 },
    ...{ hesitate: 0.35, hesitateTime: 0.7 },
    ...{ replanMin: 4, replanMax: 6, reachMin: 6, reachMax: 12, safe: 13 },
    weights: { ...WEIGHTS, wander: 0.05 },
  },
  dramatic: {
    ...{ topSpeed: 6.2, acceleration: 12, panicMin: 0.8, panicMax: 1.2, wanderEvery: 0.8 },
    weights: { ...WEIGHTS, wander: 0.4, separation: 1.1 },
  },
  // Which way was away?
  confused: {
    ...{ topSpeed: 5.4, acceleration: 8, turnRate: 5, panicMin: 0.7, panicMax: 1.3 },
    ...{ hesitate: 0.5, straightness: 0.25, whim: 1, wanderEvery: 0.9 },
    weights: { ...WEIGHTS, wander: 0.35, avoid: 0.9 },
  },
  runner: {
    ...{ topSpeed: 8, acceleration: 17, braking: 22, turnRate: 7.5, panicMin: 0.35, panicMax: 0.6 },
    ...{ reachMin: 10, reachMax: 20, safe: 22, straightness: 1, whim: 0.3, lookAhead: 3 },
    weights: { ...WEIGHTS, wander: 0.05, avoid: 1.3 },
  },
};

const ABOVE_ZERO = [
  ...['topSpeed', 'acceleration', 'braking', 'turnRate', 'reachMin', 'safe', 'candidates'],
  ...['thinkEvery', 'lookAhead', 'wanderEvery', 'replanMin'],
] as readonly Exclude<keyof MovementConfig, 'weights'>[];
const AMOUNTS = ['panicMin', 'hesitateTime', 'straightness', 'whim', 'room'] as const;
const RANGES = [['panicMin', 'panicMax'], ['replanMin', 'replanMax'], ['reachMin', 'reachMax']] as const; // prettier-ignore

/** The usual movement with changes, the later ones on top. Throws when nobody could move like that. */
export function movementConfig(...changes: (Partial<MovementConfig> | undefined)[]): MovementConfig {
  const c = changes.reduce<MovementConfig>((all, more) => ({ ...all, ...more }), NPC_MOVEMENT);
  const wrong = [
    ...ABOVE_ZERO.map((key) => !(c[key] > 0) && `${key} is not above 0`),
    ...AMOUNTS.map((key) => !(c[key] >= 0) && `${key} is no amount`),
    ...RANGES.map(([least, most]) => !(c[least] <= c[most]) && `${least} is above ${most}`),
    !(c.hesitate >= 0 && c.hesitate <= 1) && 'hesitate is no chance',
    ...Object.entries(c.weights).map(([key, weight]) => !(weight >= 0) && `the weight of ${key} is no amount`),
  ].filter((problem) => problem !== false);
  if (wrong.length) throw new Error(`Nobody can move like this: ${wrong.join(', ')}.`);
  return c;
}
