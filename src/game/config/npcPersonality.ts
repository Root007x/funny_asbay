import { NPC_EXPRESSIONS, type NpcExpression } from '../characters/npc/faces';
import { GESTURES, type GestureName } from '../characters/npc/gestures';
import type { Personality } from '../characters/npc/types';

/** At least and at most. */
export type Range = readonly [least: number, most: number];

/**
 * What makes somebody who they are, apart from what they see (npcSenses.ts) and how they run (npcMovement.ts). It
 * leads to no state that the table in npcAi.ts does not allow. Times in seconds, angles in radians, chances and
 * intensities from 0 to 1, speeds against how the clips were drawn.
 */
export interface PersonalityProfile {
  id: Personality;
  /** For players, should it ever be written anywhere. */
  displayName: string;

  /** From noticing the player to the start that everybody can see. No PANIC comes before that. */
  reactionDelay: Range;
  /** What they do meanwhile. */
  noticeGesture: GestureName | null;
  /** How wild a panic is, how near the player must be for one on the run, and how long it takes. */
  panicIntensity: number;
  /** For so long they run without throwing up their arms, however near the player is. */
  composure: number;

  /** What they do while they stand about, and how likely each is compared with the others. */
  idleGestures: Readonly<Partial<Record<GestureName, number>>>;
  /** How fast the clip of standing plays. */
  idleSpeed: number;
  /** How fast they walk and run. The steps keep time with the ground, so the clips play that much faster too. */
  walkSpeed: number;
  runSpeed: number;

  /** So many times a minute they make a gesture or look somewhere while they stand, or look back while they run. */
  gestures: number;
  glances: number;
  lookBacks: number;
  lookBackTime: Range;
  /** How far the head tips over when they look somewhere. */
  headTilt: number;
  turning: {
    /** How far they lean over for each radian a second of a turn. */
    lean: number;
    /** The chance that a panic turns them the wrong way first. */
    wrongWay: number;
    /** Whether they turn round to the player when they notice them. */
    facesPlayer: boolean;
  };

  hiding: HidingManner;

  /** How far two of a kind may differ in all their speeds. */
  variation: number;
  /** The chance that a gesture is any at all, not one of their own. */
  whims: number;
  /** The face for each occasion. null: the one that goes with the state. */
  faces: {
    notice: NpcExpression | null;
    run: NpcExpression | null;
    lookBack: NpcExpression | null;
  };
}

/** How somebody hides. Whatever is the same for everybody is in hiding.ts. */
export interface HidingManner {
  /** Seconds of fear before they think of it at all. */
  after: Range;
  /** The farthest walk to a place, in units. */
  reach: number;
  /** From 1, the nearer the better, to -1, the farther the better. */
  near: number;
  /** How much they want to be able to look round the end of the cover, from 0 to 1. */
  open: number;
  /** A place must be at least this good, or they run on. 0 is easily pleased, 1 hardly ever. */
  picky: number;
  /** What they do beside the cover before they crouch, while nobody sees it. */
  entrance: GestureName | null;
  /** How long they stay when nothing happens. */
  patience: Range;
  /** So many times a minute they look out, for how long, and the chance that they get up for it. */
  peeks: number;
  peekTime: Range;
  rises: number;
  /** How long they can be seen before they believe it and run. */
  nerve: number;
}

/** A change to a profile. The id stays. */
export type Manner = Partial<Omit<PersonalityProfile, 'id'>>;

export const PERSONALITIES: Readonly<Record<Personality, PersonalityProfile>> = {
  // Expects the worst, and it always comes.
  nervous: {
    ...{ id: 'nervous', displayName: 'ভীতু' },
    ...{ reactionDelay: [0, 0.12], noticeGesture: null, panicIntensity: 0.9, composure: 0 },
    idleGestures: { biteNails: 3, lookAround: 4, shiftWeight: 1 },
    ...{ idleSpeed: 1.12, walkSpeed: 1.05, runSpeed: 1 },
    ...{ gestures: 6, glances: 13, lookBacks: 7, lookBackTime: [0.4, 0.8], headTilt: 0.04 },
    turning: { lean: 0.03, wrongWay: 0, facesPlayer: false },
    hiding: {
      ...{ after: [0, 0.3], reach: 16, near: 0.6, open: 0.4, picky: 0.05, entrance: null },
      ...{ patience: [9, 15], peeks: 16, peekTime: [0.4, 0.9], rises: 0, nerve: 0.15 },
    },
    ...{ variation: 0.05, whims: 0.05 },
    faces: { notice: 'FRIGHTENED', run: 'FRIGHTENED', lookBack: 'FRIGHTENED' },
  },
  // Who, me? Then he sees that the player means it.
  overconfident: {
    ...{ id: 'overconfident', displayName: 'অতি আত্মবিশ্বাসী' },
    ...{ reactionDelay: [0.9, 1.5], noticeGesture: 'comeOn', panicIntensity: 0.6, composure: 3.5 },
    idleGestures: { comeOn: 3, waveOff: 3, shiftWeight: 1 },
    ...{ idleSpeed: 1, walkSpeed: 1, runSpeed: 1 },
    ...{ gestures: 5, glances: 4, lookBacks: 8, lookBackTime: [0.8, 1.3], headTilt: 0.08 },
    turning: { lean: 0.075, wrongWay: 0, facesPlayer: true },
    hiding: {
      ...{ after: [3.5, 6], reach: 16, near: 0.3, open: 1, picky: 0.4, entrance: 'waveOff' },
      ...{ patience: [6, 10], peeks: 10, peekTime: [0.9, 1.6], rises: 0.6, nerve: 0.9 },
    },
    ...{ variation: 0.04, whims: 0.05 },
    faces: { notice: 'CONFIDENT', run: null, lookBack: 'CONFIDENT' },
  },
  // Must that be now?
  lazy: {
    ...{ id: 'lazy', displayName: 'অলস' },
    ...{ reactionDelay: [0.9, 1.6], noticeGesture: null, panicIntensity: 0.3, composure: 1.5 },
    idleGestures: { stretch: 3, shiftWeight: 3, scratchHead: 1 },
    ...{ idleSpeed: 0.82, walkSpeed: 0.92, runSpeed: 0.95 },
    ...{ gestures: 3, glances: 3, lookBacks: 3, lookBackTime: [0.6, 1.1], headTilt: 0.12 },
    turning: { lean: 0.02, wrongWay: 0, facesPlayer: false },
    hiding: {
      ...{ after: [0.8, 2], reach: 11, near: 1, open: 0, picky: 0.1, entrance: null },
      ...{ patience: [12, 20], peeks: 3, peekTime: [0.6, 1.2], rises: 0, nerve: 0.7 },
    },
    ...{ variation: 0.05, whims: 0.03 },
    faces: { notice: 'SURPRISED', run: null, lookBack: null },
  },
  // The whole street is his stage.
  dramatic: {
    ...{ id: 'dramatic', displayName: 'নাটুকে' },
    ...{ reactionDelay: [0.15, 0.4], noticeGesture: null, panicIntensity: 1, composure: 0 },
    idleGestures: { despair: 4, comeOn: 1, lookAround: 1, shrug: 1 },
    ...{ idleSpeed: 1.05, walkSpeed: 1, runSpeed: 1 },
    ...{ gestures: 9, glances: 5, lookBacks: 6, lookBackTime: [0.6, 1.2], headTilt: 0.16 },
    turning: { lean: 0.09, wrongWay: 0, facesPlayer: true },
    hiding: {
      ...{ after: [1, 2.5], reach: 16, near: 0.4, open: 0.5, picky: 0.2, entrance: 'despair' },
      ...{ patience: [7, 12], peeks: 9, peekTime: [0.7, 1.3], rises: 0.2, nerve: 0.3 },
    },
    ...{ variation: 0.05, whims: 0.1 },
    faces: { notice: 'DRAMATIC', run: 'DRAMATIC', lookBack: 'DRAMATIC' },
  },
  // What was that? Where was that?
  confused: {
    ...{ id: 'confused', displayName: 'বিভ্রান্ত' },
    ...{ reactionDelay: [0.7, 1.4], noticeGesture: 'tiltHead', panicIntensity: 0.5, composure: 1 },
    idleGestures: { scratchHead: 3, tiltHead: 3, lookAround: 3, shrug: 2 },
    ...{ idleSpeed: 1, walkSpeed: 0.97, runSpeed: 1 },
    ...{ gestures: 7, glances: 10, lookBacks: 5, lookBackTime: [0.5, 1], headTilt: 0.26 },
    turning: { lean: 0.05, wrongWay: 0.45, facesPlayer: false },
    hiding: {
      ...{ after: [1.5, 3.5], reach: 14, near: 0.2, open: 0.3, picky: 0.15, entrance: 'lookAround' },
      ...{ patience: [6, 12], peeks: 8, peekTime: [0.6, 1.4], rises: 0.1, nerve: 0.6 },
    },
    ...{ variation: 0.08, whims: 0.2 },
    faces: { notice: 'CONFUSED', run: 'CONFUSED', lookBack: 'CONFUSED' },
  },
  // Has been waiting for this.
  fastRunner: {
    ...{ id: 'fastRunner', displayName: 'দ্রুত দৌড়বিদ' },
    ...{ reactionDelay: [0.05, 0.25], noticeGesture: null, panicIntensity: 0.35, composure: 2 },
    idleGestures: { warmUp: 4, shiftWeight: 2, lookAround: 1 },
    ...{ idleSpeed: 1.2, walkSpeed: 1.08, runSpeed: 1.03 },
    ...{ gestures: 7, glances: 6, lookBacks: 11, lookBackTime: [0.4, 0.8], headTilt: 0.03 },
    turning: { lean: 0.055, wrongWay: 0, facesPlayer: false },
    hiding: {
      ...{ after: [2, 4], reach: 28, near: -0.8, open: 0.4, picky: 0.45, entrance: null },
      ...{ patience: [5, 8], peeks: 9, peekTime: [0.4, 0.8], rises: 0, nerve: 0.25 },
    },
    ...{ variation: 0.03, whims: 0.05 },
    faces: { notice: 'SURPRISED', run: null, lookBack: 'CONFIDENT' },
  },
};
export const PERSONALITY_IDS = Object.keys(PERSONALITIES) as readonly Personality[];

/** Nobody takes longer than this to notice what they have noticed, or runs backwards for longer. */
const LONGEST: Readonly<Record<'reactionDelay' | 'lookBackTime', number>> = { reactionDelay: 4, lookBackTime: 3 };
/** Nobody hides for longer than this at a time, or goes farther for it. */
const LONGEST_HIDING = 60;
const FARTHEST = 40;
const SHARES = ['panicIntensity', 'whims'] as const;
const AMOUNTS = ['composure', 'headTilt'] as const;
const SPEEDS = ['idleSpeed', 'walkSpeed', 'runSpeed'] as const;
const PER_MINUTE = ['gestures', 'glances', 'lookBacks'] as const;

/** A personality with changes, the later ones on top. Throws when nobody could be like that. */
export function personalityConfig(id: Personality, ...changes: (Manner | undefined)[]): PersonalityProfile {
  const c = changes.reduce<PersonalityProfile>((all, more) => ({ ...all, ...more }), PERSONALITIES[id]);
  const wrong = [
    ...(Object.keys(LONGEST) as (keyof typeof LONGEST)[]).map((key) => {
      const [least, most] = c[key];
      return !(least >= 0 && least <= most && most <= LONGEST[key]) && `${key} is no time`;
    }),
    ...SHARES.map((key) => !(c[key] >= 0 && c[key] <= 1) && `${key} is not from 0 to 1`),
    ...AMOUNTS.map((key) => !(c[key] >= 0) && `${key} is no amount`),
    ...SPEEDS.map((key) => !(c[key] >= 0.5 && c[key] <= 1.6) && `${key} is too far from 1`),
    // More would be a twitch.
    ...PER_MINUTE.map((key) => !(c[key] >= 0 && c[key] <= 30) && `${key} are not 0 to 30 a minute`),
    !(c.variation >= 0 && c.variation <= 0.3) && 'variation is not from 0 to 0.3',
    !(c.turning.lean >= 0) && 'lean is no amount',
    !(c.turning.wrongWay >= 0 && c.turning.wrongWay <= 1) && 'wrongWay is no chance',
    ...Object.entries(c.idleGestures).flatMap(([name, weight]) => [
      !(name in GESTURES) && `there is no gesture ${name}`,
      !(weight >= 0) && `the weight of ${name} is no amount`,
    ]),
    c.noticeGesture !== null && !(c.noticeGesture in GESTURES) && `there is no gesture ${c.noticeGesture}`,
    ...(['after', 'patience', 'peekTime'] as const).map((key) => {
      const [least, most] = c.hiding[key];
      return !(least >= 0 && least <= most && most <= LONGEST_HIDING) && `${key} is no time to hide`;
    }),
    ...(['open', 'rises'] as const).map(
      (key) => !(c.hiding[key] >= 0 && c.hiding[key] <= 1) && `${key} is not from 0 to 1`,
    ),
    ...(['picky', 'nerve'] as const).map((key) => !(c.hiding[key] >= 0) && `${key} is no amount`),
    !(Math.abs(c.hiding.near) <= 1) && 'near is not from -1 to 1',
    !(c.hiding.reach > 0 && c.hiding.reach <= FARTHEST) && `reach is not up to ${FARTHEST}`,
    !(c.hiding.peeks >= 0 && c.hiding.peeks <= 30) && 'peeks are not 0 to 30 a minute',
    c.hiding.entrance !== null && !(c.hiding.entrance in GESTURES) && `there is no gesture ${c.hiding.entrance}`,
    ...Object.values(c.faces).map((face) => face !== null && !(face in NPC_EXPRESSIONS) && `there is no face ${face}`),
  ].filter((problem) => problem !== false);
  if (wrong.length) throw new Error(`Nobody can be "${id}" like this: ${wrong.join(', ')}.`);
  return c;
}
