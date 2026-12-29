import type { CharacterKind } from '../characters/cast';
import type { ClipName, Reaction } from '../characters/clips';
import type { Person } from '../characters/Person';
import type { Moving } from '../core/math';
import type { Speaker } from '../effects/SpeechBubbles';
import type { HidingSpot } from '../world/types';

export type NpcMode =
  /** Peeks out from a hiding place. */
  | 'hiding'
  /** Pretends to have nothing to do with it. */
  | 'innocent'
  /** Has seen the player: a moment of shock. */
  | 'detected'
  | 'running'
  /** Hit by the broom, but not down yet: stumbles, then runs on. */
  | 'hurt'
  /** Got away and walks to a new hiding place. */
  | 'returning'
  /** Makes for the border. */
  | 'border'
  /** Stands at the barrier and begs to be taken along. */
  | 'pleading'
  | 'caught';

/** Somebody with a body on the street. */
export interface Actor extends Moving, Speaker {
  kind: CharacterKind;
  body: Person;
  yaw: number;
}

export interface Npc extends Actor {
  mode: NpcMode;
  spot: HidingSpot | null;
  /** The clip of the innocent act, if any. */
  act: ClipName | null;
  /** Seconds in the current mode. */
  t: number;
  /** Seconds since appearing. */
  born: number;
  vx: number;
  vz: number;
  /** The heading while running. */
  dir: number;
  /** Seconds to the next choice of heading. */
  think: number;
  /** Seconds to the next line. */
  talk: number;
  /** How often they have cried out while running. */
  cries: number;
  /** Seconds spent running. */
  run: number;
  /** Seconds spent out of the player's sight. */
  away: number;
  /** Seconds spent pushing against something. */
  stuck: number;
  /** Seconds to the next footstep. */
  foot: number;
  /** The phase of the peeking. */
  peek: number;
  /** The way to the next hiding place. */
  flow: Int32Array | null;
  /** How they take being caught. batted: hit for six by a heavy attack, and in the air. */
  reaction: Reaction | 'batted' | null;
  /** Height above the ground, now and a step ago, and the speed upward; only used once batted. */
  lift: number;
  plift: number;
  vy: number;
  excused: boolean;
  /** Broom hits taken so far, and the number of the last swing that landed. */
  hits: number;
  struck: number;
  /** Ready to leave the street. */
  gone: boolean;
}
