import type { ActionSound } from '../../audio/actionSounds';
import type { CharacterKind } from '../../characters/cast';
import type { ClipName } from '../../characters/clips';
import type { Mood } from '../../characters/faces';
import type { Point } from '../../core/math';
import type { Speaker } from '../../effects/SpeechBubbles';
import type { OpenGroundOptions } from '../../world/openGround';
import type { Prop, PropName } from '../props/types';
import type { EventActor } from '../types';
import type { Reward } from './EventRewardManager';
import type { EventRun } from './EventRun';

/** What the game lends to events. The engine knows nothing else about the game, so it can be tested alone. */
export interface EventWorld {
  readonly player: Point & { y: number; yaw: number };
  readonly touch: boolean;
  rand: () => number;
  pick: <T>(list: readonly T[]) => T;
  blocked: (x: number, z: number) => boolean;
  /** Clear ground of half-size hw by hd near the player. */
  open: (hw: number, hd: number, options?: OpenGroundOptions) => Point;
  puff: (
    x: number,
    y: number,
    z: number,
    count: number,
    colors: readonly string[],
    speed: number,
    size: number,
    life: number,
    gravity?: number,
  ) => void;
  say: (who: Speaker, words: string, life?: number, style?: string) => void;
  sound: (name: ActionSound) => void;

  takeProp: <K extends PropName>(name: K) => Prop<K>;
  giveProp: (prop: Prop) => void;
  borrowActor: (kind: CharacterKind, x: number, z: number, yaw: number, clip: ClipName, mood: Mood) => EventActor;
  returnActor: (actor: EventActor) => void;
  /** outro: 1, falling to 0 as the event packs up. */
  stepActor: (actor: EventActor, dt: number, outro: number) => void;

  announced: (e: EventRun) => void;
  /** One step closer to the end. */
  scored: (e: EventRun, x: number, z: number) => void;
  finished: (e: EventRun, won: boolean, reward: Reward) => void;
}
