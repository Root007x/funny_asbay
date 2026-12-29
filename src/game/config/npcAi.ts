import type { NpcId, NpcState, Personality } from '../characters/npc/types';
import { HIDING, hidingConfig, type HidingConfig } from './hiding';
import { MOVEMENT_OF, movementConfig, type MovementConfig } from './npcMovement';
import { PERSONALITY_IDS, personalityConfig, type Manner } from './npcPersonality';
import { FULL, SENSES_OF, sensesConfig, type SensesConfig } from './npcSenses';

/** What can be on the mind of a street character. The states of its body, NpcState, are the clips that show them. */
export const AI_STATES = ['IDLE', 'PATROL', 'ALERT', 'PANIC', 'FLEE', 'HIDE', 'REACT'] as const;
export type AiState = (typeof AI_STATES)[number];

/** At this much awareness of the player, on to that state. */
export interface Notice {
  at: number;
  to: AiState;
}

/** How the minds of street characters work. Lengths in units, times in seconds. */
export interface NpcAiConfig {
  /** Which states may follow which. Everything else is refused. */
  transitions: Readonly<Record<AiState, readonly AiState[]>>;
  /** What shows each state, the best first: the first one is taken that the model has a clip for. */
  shows: Readonly<Record<AiState, readonly NpcState[]>>;
  /** The least time between two changes. */
  cooldown: number;
  /** Whether people go for walks by themselves. */
  patrol: boolean;
  /** How long they stand between two walks. */
  restMin: number;
  restMax: number;
  /** The most points of a walk besides the one where it begins. */
  patrolStops: number;
  /** From one point to the next. */
  legMin: number;
  legMax: number;
  /** Walkers stop when somebody is this near ahead of them. */
  personalSpace: number;
  /** null: as long as the clip lasts. */
  alertTime: number | null;
  /** What an alert leads to when nobody asked for anything else meanwhile. */
  alertNext: AiState;
  /** null: as long as the clip lasts. */
  reactTime: number | null;
  /** In which states the player is noticed, and what that leads to. In the others awareness changes nothing. */
  notices: Readonly<Partial<Record<AiState, Notice>>>;
  /** An alert, and running away, goes on for as long as awareness is above this. */
  calmAt: number;
  /** How the senses of each character differ from NPC_SENSES. */
  sensesOf: Readonly<Partial<Record<NpcId, Partial<SensesConfig>>>>;
  /** How each character moves, compared with NPC_MOVEMENT. */
  movementOf: Readonly<Partial<Record<NpcId, Partial<MovementConfig>>>>;
  /** Changes to PERSONALITIES, on top of those of a character's definition. */
  personalityOf: Readonly<Partial<Record<Personality, Manner>>>;
  /** How they look for hiding places and are found there. */
  hiding: Readonly<HidingConfig>;
}

export const NPC_AI: Readonly<NpcAiConfig> = {
  transitions: {
    IDLE: ['PATROL', 'ALERT', 'REACT'],
    PATROL: ['IDLE', 'ALERT', 'REACT'],
    ALERT: ['PANIC', 'FLEE', 'IDLE'],
    PANIC: ['FLEE', 'HIDE', 'REACT'],
    FLEE: ['HIDE', 'PANIC', 'REACT', 'IDLE'],
    HIDE: ['ALERT', 'FLEE', 'IDLE'],
    REACT: ['IDLE', 'PANIC', 'FLEE'],
  },
  shows: {
    IDLE: ['IDLE'],
    PATROL: ['WALK', 'IDLE'],
    ALERT: ['REACTION', 'IDLE'],
    PANIC: ['PANIC', 'REACTION', 'IDLE'],
    FLEE: ['RUN', 'PANIC', 'IDLE'],
    HIDE: ['HIDE', 'IDLE'],
    REACT: ['REACTION', 'IDLE'],
  },
  cooldown: 0.15,
  patrol: true,
  restMin: 4,
  restMax: 11,
  patrolStops: 2,
  legMin: 2.5,
  legMax: 9,
  personalSpace: 1.4,
  alertTime: null,
  alertNext: 'IDLE',
  reactTime: null,
  notices: {
    IDLE: { at: 21, to: 'ALERT' },
    PATROL: { at: 21, to: 'ALERT' },
    ALERT: { at: 81, to: 'PANIC' },
  },
  calmAt: 10,
  sensesOf: SENSES_OF,
  movementOf: MOVEMENT_OF,
  personalityOf: {},
  hiding: HIDING,
};

const AMOUNTS = [
  'cooldown',
  'restMin',
  'restMax',
  'patrolStops',
  'legMin',
  'legMax',
  'personalSpace',
  'calmAt',
] as const;

/** The usual settings with some changed. Throws when somebody could get stuck with them. */
export function npcAiConfig(changes: Partial<NpcAiConfig> = {}): NpcAiConfig {
  const c = { ...NPC_AI, ...changes };
  const { transitions, alertNext } = c;
  for (const senses of Object.values(c.sensesOf)) sensesConfig(senses);
  for (const movement of Object.values(c.movementOf)) movementConfig(movement);
  for (const id of PERSONALITY_IDS) personalityConfig(id, c.personalityOf[id]);
  hidingConfig(c.hiding);
  const notices = Object.entries(c.notices) as [AiState, Notice][];
  const wrong = [
    ...AI_STATES.flatMap((from) => [
      ...transitions[from]
        .filter((to) => !AI_STATES.includes(to))
        .map((to) => `${from} leads to ${to}, which is no state`),
      transitions[from].includes(from) && `${from} leads to itself`,
    ]),
    // These end by themselves.
    ...(['PATROL', 'REACT'] as const).map(
      (from) => !transitions[from].includes('IDLE') && `${from} cannot go back to IDLE`,
    ),
    !transitions.ALERT.includes(alertNext) && `ALERT cannot go on to ${alertNext}`,
    ...notices.flatMap(([from, { at, to }]) => [
      !transitions[from].includes(to) && `${from} cannot go on to ${to}`,
      !(at > 0 && at <= FULL) && `${from} notices the player at ${at}`,
      from !== 'ALERT' && at <= c.calmAt && `calmAt is not below what ${from} needs`,
    ]),
    ...AMOUNTS.map((key) => !(c[key] >= 0) && `${key} is no amount`),
    ...(['alertTime', 'reactTime'] as const).map((key) => c[key] !== null && !(c[key] >= 0) && `${key} is no time`),
    c.restMin > c.restMax && 'restMin is above restMax',
    c.legMin > c.legMax && 'legMin is above legMax',
  ].filter((problem) => problem !== false);
  if (wrong.length) throw new Error(`Minds cannot be set up like this: ${wrong.join(', ')}.`);
  return c;
}
