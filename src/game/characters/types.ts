import type { Parts } from './shapes';

/** What a figure's builder fills in: the shapes of each limb and where they join. */
export interface FigureSpec {
  torso: Parts;
  head: Parts;
  armL: Parts;
  armR: Parts;
  legL: Parts;
  legR: Parts;
  /** Eye radius and place on the head. */
  eye: number;
  eyeY: number;
  eyeZ: number;
  mouthY: number;
  /** How far out and up the shoulders sit. */
  shoulder: [x: number, y: number];
  /** How high the head sits above the hips. */
  neck: number;
}
