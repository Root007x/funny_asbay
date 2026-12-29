import type { Heed, Speech } from '../dialogue/Speech';
import type { PersonPool } from '../characters/PersonPool';
import type { SoundSystem } from '../audio/SoundSystem';
import type { Particles } from '../effects/Particles';
import type { Speaker, SpeechBubbles } from '../effects/SpeechBubbles';
import type { RandomEventManager } from '../events/engine/RandomEventManager';
import type { InputController } from '../input/InputController';
import type { Sandals } from '../effects/Sandals';
import type { Families } from '../rally/Families';
import type { Rallies } from '../rally/Rallies';
import type { Crowd } from '../npc/Crowd';
import type { Player } from '../player/Player';
import type { NpcPopulation } from '../population/NpcPopulation';
import type { NavGrid } from '../world/NavGrid';
import type { Street } from '../world/buildStreet';
import type { CameraRig } from './CameraRig';
import type { LaunchOptions } from './launchOptions';
import type { SeededRandom } from './random';
import type { Feedback, RunState } from './RunState';
import type { Stage } from './Stage';

export type SceneName = 'title' | 'intro' | 'play' | 'pause' | 'figures';

/** What the game's systems may use of one another. Game builds it and hands it out. */
export interface GameContext {
  readonly options: LaunchOptions;
  readonly stage: Stage;
  readonly cameraRig: CameraRig;
  readonly random: SeededRandom;
  readonly street: Street;
  readonly nav: NavGrid;
  readonly sound: SoundSystem;
  readonly speech: Speech;
  readonly input: InputController;
  readonly people: PersonPool;
  readonly particles: Particles;
  readonly bubbles: SpeechBubbles;
  readonly feedback: Feedback;
  readonly player: Player;
  readonly crowd: Crowd;
  readonly rallies: Rallies;
  readonly families: Families;
  readonly sandals: Sandals;
  /** The people who only stand about. They have no part in the chase. */
  readonly population: NpcPopulation;
  readonly events: RandomEventManager;
  /** The current run; replaced on every restart. */
  readonly run: RunState;
  /** What happened, for checks to read. */
  readonly log: LogEntry[];

  /** Someone says something: one bubble each, a new line replaces the old. */
  say(who: Speaker, words: string, life?: number, heed?: Heed): void;
  addScore(points: number): void;
  go(scene: SceneName): void;
  /** Shows the television clip, after which the chase begins. */
  broadcast(): void;
  /** Starts a new run. */
  start(): void;
  /** Empties the street and puts everybody at their starting places. */
  reset(): void;
  /** Sends everybody and everything home. */
  clearStreet(): void;
}

export interface LogEntry {
  t: number;
  tag?: string;
  event?: string;
  phase?: string;
  pts?: number;
}
