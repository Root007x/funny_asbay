import type { NpcCharacter } from '../characters/npc/NpcCharacter';
import type { NpcState } from '../characters/npc/types';
import type { AiState, NpcAiConfig } from '../config/npcAi';
import type { MovementConfig } from '../config/npcMovement';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import type { SpawnPlace } from '../population/SpawnPlaces';
import type { Escape } from './Escape';
import type { Hideout } from './Hideout';
import type { Manners } from './Manners';
import type { NpcBody, NpcMover } from './NpcMover';
import type { NpcSenses, PlayerPlace } from './NpcSenses';
import type { State } from './StateMachine';

/** What goes with a state for this one time. Each state reads only what concerns it. */
export interface NpcOrder {
  /** ALERT, PANIC, REACT: seconds, instead of the usual time. */
  readonly duration?: number;
  /** ALERT: seconds before they start. The duration counts from there. */
  readonly delay?: number;
  /** ALERT: what comes after it, instead of the usual. FLEE with a target: what comes once they are there. */
  readonly next?: AiState;
  /** FLEE: where to, or roughly in which direction. Without either they find a way themselves. */
  readonly target?: Readonly<Point>;
  readonly direction?: Readonly<Point>;
  /** With a target: stay clear of the player on the way there, and do not go at all if that is impossible. */
  readonly wary?: boolean;
  /** HIDE: where. Without it, the place they chose themselves, or else right where they are. */
  readonly spot?: Readonly<Point>;
}

/** The points somebody walks between, there and back. The first is where they were at the start. */
export interface PatrolRoute {
  stops: readonly Readonly<Point>[];
  /** Which one is next. */
  next: number;
  /** Up or down the list. */
  way: 1 | -1;
}

/** Everything the states of one person may use. Nothing in it is shared with anybody else, apart from the settings. */
export interface NpcAiContext {
  readonly id: string;
  /** The figure: `root` is the scene object, `animation` its clips, `definition` who they are. */
  readonly character: NpcCharacter;
  readonly body: NpcBody;
  /** The only thing that moves the body. */
  readonly mover: NpcMover;
  /** Finds ways to escape and steers the mover along them. */
  readonly escape: Escape;
  /** Finds hiding places, and knows how it goes there. */
  readonly hideout: Hideout;
  readonly config: Readonly<NpcAiConfig>;
  /** How they move. */
  readonly movement: Readonly<MovementConfig>;
  /** Where they appeared, and in which zone. */
  readonly spawn: SpawnPlace;
  /** The one player there is, or null while they are not on the street. */
  readonly player: () => Readonly<PlayerPlace> | null;
  /** How they carry themselves, by their personality. */
  readonly manners: Manners;
  /** What they have noticed of the player. */
  readonly senses: NpcSenses;
  /** Their own chances. */
  readonly random: Rng;
  readonly patrol: PatrolRoute;
  /** What each state was last told. */
  readonly data: Record<AiState, NpcOrder>;
  /** Seconds until the current state is over. States that end by themselves set it when they begin. */
  left: number;
  /** ALERT: seconds until they start. Before that no awareness brings them to a PANIC. */
  wait: number;
  /** What the state that ends now tells the next one. */
  handover: NpcOrder | null;
  /** On the run: the state whose clips are showing, and which of them. */
  gait: AiState;
  style: NpcState | null;
  readonly state: AiState | null;
  readonly previous: AiState | null;
}

export type NpcAiState = State<AiState, NpcAiContext>;
