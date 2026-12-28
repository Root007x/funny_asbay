/** Arms and hands, for anybody. Only left ones: flip() makes the right ones. */
import { along, block, chain, union, type Sdf, type Vec } from './sdf.ts';

const S = Math.SQRT1_2;
/** Along the left arm as it is modelled, 45 degrees out, and toward the palm. The thumb is toward +z. */
export const DOWN_ARM: Vec = [S, -S, 0];
export const PALM: Vec = [-S, -S, 0];
const Z: Vec = [0, 0, 1];

const FINGERS = [0.063, 0.0215, -0.0205, -0.061];
const FINGER_LENGTH = [0.94, 1.06, 1, 0.82];

export interface Arm {
  shoulder: Vec;
  elbow: Vec;
  wrist: Vec;
  /** At the shoulder, the elbow, the forearm and the wrist. */
  radii: readonly [number, number, number, number];
  /** 1 for the usual size. */
  hand?: number;
}

export const armSkin = ({ shoulder, elbow, wrist, radii: [top, bend, fore, end] }: Arm): Sdf =>
  union(
    0.03,
    chain([along(shoulder, [DOWN_ARM, 0.02]), elbow], [top, bend]),
    chain([elbow, along(elbow, [DOWN_ARM, 0.07]), wrist], [bend, fore, end], 0.03),
  );

/** How the fingers bend, each point given as [down the arm, toward the palm], and the thumb with a third number. */
export interface HandShape {
  bends: readonly (readonly [number, number])[];
  thumb: readonly (readonly [number, number, number])[];
}
export const OPEN: HandShape = {
  bends: [
    [0.105, 0],
    [0.158, 0.008],
    [0.198, 0.03],
    [0.222, 0.062],
  ],
  thumb: [
    [0.025, 0.012, 0.055],
    [0.07, 0.04, 0.105],
    [0.12, 0.056, 0.118],
  ],
};
export const FIST: HandShape = {
  bends: [
    [0.105, 0],
    [0.15, 0.022],
    [0.158, 0.082],
    [0.112, 0.124],
    [0.062, 0.108],
  ],
  thumb: [
    [0.025, 0.014, 0.055],
    [0.045, 0.066, 0.102],
    [0.085, 0.124, 0.082],
  ],
};

/** The arm with its hand. */
export function handOf(arm: Arm, { bends, thumb }: HandShape): Sdf {
  const { wrist, hand: k = 1 } = arm;
  const palm = block(
    along(wrist, [DOWN_ARM, 0.058 * k], [PALM, 0.004 * k]),
    [0.066 * k, 0.034 * k, 0.081 * k],
    0.032 * k,
    [DOWN_ARM, PALM, Z],
  );
  return union(
    0.026,
    armSkin(arm),
    palm,
    // The fingers touch, but do not melt into one another.
    union(
      0.004,
      ...FINGERS.map((z, i) =>
        chain(
          bends.map(([d, n]) =>
            along(
              wrist,
              [DOWN_ARM, (0.105 + (d - 0.105) * FINGER_LENGTH[i]) * k],
              [PALM, n * k],
              [Z, z * (1 + (d - 0.1) * 0.8) * k],
            ),
          ),
          bends.map((_, b) => (0.0245 - b * 0.0014) * k),
          0.006,
        ),
      ),
    ),
    chain(
      thumb.map(([d, n, z]) => along(wrist, [DOWN_ARM, d * k], [PALM, n * k], [Z, z * k])),
      [0.034 * k, 0.03 * k, 0.026 * k],
      0.008,
    ),
  );
}
