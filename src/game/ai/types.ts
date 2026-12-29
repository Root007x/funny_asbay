import type { NpcCharacter } from '../characters/npc/NpcCharacter';
import type { AiState, NpcAiConfig } from '../config/npcAi';
import type { MovementConfig } from '../config/npcMovement';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import type { SpawnPlace } from '../population/SpawnPlaces';
import type { Escape } from './Escape';
import type { NpcBody, NpcMover } from './NpcMover';
import type { NpcSenses, PlayerPlace } from './NpcSenses';
import type { State } from './StateMachine';

/** What goes with a state for this one time. Each state reads only what concerns it. */
export interface NpcOrder {
  /** ALERT, PANIC, REACT: seconds, instead of the usual time. */
  readonly duration?: number;
  /** ALERT: what comes after it, instead of the usual. FLEE with a target: what comes once they are there. */
  readonly next?: AiState;
  /** FLEE: where to, or roughly in which direction. Without either they find a way themselves. */
  readonly target?: Readonly<Point>;
  readonly direction?: Readonly<Point>;
  /** HIDE: the hiding place. Nobody looks for one yet. */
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
  readonly config: Readonly<NpcAiConfig>;
  /** How they move. */
  readonly movement: Readonly<MovementConfig>;
  /** Where they appeared, and in which zone. */
  readonly spawn: SpawnPlace;
  /** The one player there is, or null while they are not on the street. */
  readonly player: () => Readonly<PlayerPlace> | null;
  /** What they have noticed of the player. */
  readonly senses: NpcSenses;
  /** Their own chances. */
  readonly random: Rng;
  readonly patrol: PatrolRoute;
  /** What each state was last told. */
  readonly data: Record<AiState, NpcOrder>;
  /** Seconds until the current state is over. States that end by themselves set it when they begin. */
  left: number;
  /** FLEE: the state whose clips are showing. */
  gait: AiState;
  readonly state: AiState | null;
  readonly previous: AiState | null;
}

export type NpcAiState = State<AiState, NpcAiContext>;
