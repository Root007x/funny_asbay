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
  /** Eyes smaller than they are spaced for. */
  eyeScale?: number;
  mouthY: number;
  /** How far out and up the shoulders sit. */
  shoulder: [x: number, y: number];
  /** How high the head sits above the hips. */
  neck: number;
  /** The head with all of its face, larger than it was built. */
  headScale?: number;
  mouthScale?: number;
  /** The colour of the brows. */
  brow?: string;
}
