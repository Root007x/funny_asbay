import type { Action } from './bindings';

/**
 * One way to steer: the keyboard, a touch screen, later perhaps a gamepad. The sources know nothing of one
 * another; InputController adds them up.
 */
export interface InputSource {
  /** The wanted direction as the player sees it: x to the right, z toward the viewer. */
  readonly x: number;
  readonly z: number;
  readonly sprint: boolean;
  /** True for one step after the press. */
  pressed(action: Action): boolean;
  /** Forgets the presses of this step. */
  endStep(): void;
  /** Lets go of everything, for when the page loses the player. */
  release(): void;
  dispose(): void;
}
