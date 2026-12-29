/** x: back (ahead is negative), out: away from the body, bend: the elbow, twist: the elbow turned inward. */
export type ArmPose = readonly [x: number, out: number, bend: number, twist?: number];
/** Turns about x (down), y (to the left) and z (toward the right shoulder), in radians. */
export type Turn = readonly [x: number, y: number, z: number];

/** A part of a pose. The head and trunk are turned on top of the clip; an arm that is named goes there instead. */
export interface GesturePose {
  head?: Turn;
  trunk?: Turn;
  left?: ArmPose;
  right?: ArmPose;
}

/** A small act with head, trunk and arms, laid over whatever clip plays. */
export interface Gesture {
  seconds: number;
  /** From pose to pose. Before the first, after the last and in {} there is only the clip. */
  poses: readonly (readonly [at: number, pose: GesturePose])[];
}

/** Both arms the same way. */
const both = (arm: ArmPose) => ({ left: arm, right: arm });

const SCRATCH: ArmPose = [-2.2, 0.62, 1.75, -0.1];
const FACE: ArmPose = [-1.5, 0.15, 2.3, 0.3];
const WIPE: ArmPose = [-2.05, 0.2, 2.05, 0.35];
const SHRUG: ArmPose = [-0.45, 0.8, 1.8, -0.75];

/**
 * The model files have no clips for these: they are worked out here, joint by joint, in the same terms as the clips
 * in tools/character/npc/motions.ts.
 */
export const GESTURES = {
  /** Over one shoulder, then over the other. */
  lookAround: {
    seconds: 2.8,
    poses: [
      ...[
        [0, {}],
        [0.5, { head: [0, 0.7, 0], trunk: [0, 0.2, 0] }],
        [1, { head: [0, 0.75, 0.05], trunk: [0, 0.2, 0] }],
      ],
      ...[
        [1.7, { head: [0, -0.7, 0], trunk: [0, -0.2, 0] }],
        [2.2, { head: [0.04, -0.75, -0.05], trunk: [0, -0.2, 0] }],
      ],
      [2.8, {}],
    ] as const,
  },
  tiltHead: {
    seconds: 1.8,
    poses: [
      [0, {}],
      [0.35, { head: [0.05, 0.15, 0.36] }],
      [0.95, { head: [0.02, 0.2, 0.38] }],
      [1.3, { head: [0, -0.1, -0.26] }],
      [1.8, {}],
    ],
  },
  /** From one leg to the other, as far as one sees it above the hips. */
  shiftWeight: {
    seconds: 2.4,
    poses: [
      [0, {}],
      [0.6, { trunk: [0.02, 0.05, 0.12], head: [0, 0, -0.09] }],
      [1.3, { trunk: [0.02, 0.05, 0.12], head: [0.04, 0.12, -0.09] }],
      [1.8, { trunk: [0, -0.04, -0.06], head: [0, 0, 0.04] }],
      [2.4, {}],
    ],
  },
  shrug: {
    seconds: 1.6,
    poses: [
      [0, {}],
      [0.45, { ...both(SHRUG), head: [-0.05, 0, 0.2], trunk: [-0.05, 0, 0] }],
      [1.05, { ...both(SHRUG), head: [-0.05, 0.1, 0.24], trunk: [-0.05, 0, 0] }],
      [1.6, {}],
    ],
  },
  scratchHead: {
    seconds: 2.3,
    poses: [
      [0, {}],
      [0.5, { right: SCRATCH, head: [0.1, 0, 0.16] }],
      ...([0.7, 0.9, 1.1, 1.3, 1.5] as const).map(
        (at, i) =>
          [at, { right: [-2.2 + (i % 2) * 0.12, 0.62, 1.6 + (i % 2) * 0.3, -0.1], head: [0.1, 0.1, 0.2] }] as const,
      ),
      [1.7, { right: SCRATCH, head: [0.05, -0.1, 0.1] }],
      [2.3, {}],
    ],
  },
  /** Both hands before the mouth. */
  biteNails: {
    seconds: 2,
    poses: [
      [0, {}],
      [0.45, { ...both(FACE), head: [0.12, 0, 0], trunk: [0.08, 0, 0] }],
      [0.8, { ...both([-1.55, 0.15, 2.36, 0.3]), head: [0.1, 0.4, 0], trunk: [0.1, 0.06, 0] }],
      [1.3, { ...both(FACE), head: [0.1, -0.4, 0], trunk: [0.1, -0.06, 0] }],
      [2, {}],
    ],
  },
  /** Arms wide, chin up: who, me, afraid? */
  comeOn: {
    seconds: 1.7,
    poses: [
      [0, {}],
      [0.45, { ...both([-0.45, 1.2, 0.45]), trunk: [-0.16, 0, 0], head: [-0.16, 0, 0] }],
      [0.75, { ...both([-0.75, 1.0, 1.1]), trunk: [-0.16, 0, 0], head: [-0.2, 0, 0.08] }],
      [1.1, { ...both([-0.45, 1.2, 0.45]), trunk: [-0.18, 0, 0], head: [-0.16, 0, -0.06] }],
      [1.7, {}],
    ],
  },
  /** One hand waves it all away. */
  waveOff: {
    seconds: 1.5,
    poses: [
      [0, {}],
      [0.4, { right: [-1.35, 0.3, 1.5, 0.3], head: [-0.08, 0.2, 0.05], trunk: [-0.06, 0, 0] }],
      [0.65, { right: [-1.2, 0.85, 0.5], head: [-0.08, -0.2, -0.05], trunk: [-0.06, 0, 0] }],
      [0.95, { right: [-1.2, 0.8, 0.6], head: [-0.08, -0.2, -0.05], trunk: [-0.06, 0, 0] }],
      [1.5, {}],
    ],
  },
  /** The back of a hand on the forehead, the other arm far from it all. */
  despair: {
    seconds: 2.4,
    poses: [
      [0, {}],
      [
        0.55,
        { right: [-2.35, 0.55, 0.95, 0.35], left: [-1.1, 1.1, 0.25], trunk: [-0.18, 0, 0], head: [-0.22, 0, 0.12] },
      ],
      [
        1.2,
        {
          right: [-2.35, 0.55, 0.95, 0.35],
          left: [-1.4, 1.15, 0.2],
          trunk: [-0.2, 0.08, 0],
          head: [-0.22, -0.2, 0.18],
        },
      ],
      [1.7, { right: [-0.95, 0.25, 1.9, 0.72], left: [-0.9, 0.7, 0.9], trunk: [0.1, 0, 0], head: [0.12, 0, 0] }],
      [2.4, {}],
    ],
  },
  /** With a yawn. */
  stretch: {
    seconds: 3,
    poses: [
      [0, {}],
      [0.9, { ...both([-2.7, 0.5, 0.7]), trunk: [-0.18, 0, 0], head: [-0.3, 0, 0] }],
      [1.7, { ...both([-2.9, 0.4, 0.25]), trunk: [-0.22, 0, 0.1], head: [-0.36, 0, 0.08] }],
      [2.2, { ...both([-2.0, 0.9, 0.9]), trunk: [-0.05, 0, 0], head: [0.05, 0, 0] }],
      [3, {}],
    ],
  },
  /** That was close. */
  wipeBrow: {
    seconds: 1.9,
    poses: [
      [0, {}],
      [0.45, { right: WIPE, head: [0.06, 0.18, 0], trunk: [0.06, 0, 0] }],
      [0.9, { right: [-2.1, 0.75, 1.8, 0], head: [0.06, -0.2, 0], trunk: [0.06, 0, 0] }],
      [1.25, { right: [-0.9, 1.0, 0.5], head: [0.18, 0, 0], trunk: [0.12, 0, 0] }],
      [1.9, {}],
    ],
  },
  /** Runs with the arms alone. */
  warmUp: {
    seconds: 2,
    poses: [
      [0, {}],
      ...([0.3, 0.6, 0.9, 1.2, 1.5] as const).map((at, i) => {
        const [ahead, back]: ArmPose[] = [[-0.75, 0.22, 1.7], [0.6, 0.22, 1.7]]; // prettier-ignore
        const turned = i % 2 ? 0.12 : -0.12;
        return [at, { left: i % 2 ? ahead : back, right: i % 2 ? back : ahead, trunk: [0.05, turned, 0] }] as const;
      }),
      [2, {}],
    ],
  },
} satisfies Record<string, Gesture>;

export type GestureName = keyof typeof GESTURES;
export const GESTURE_NAMES = Object.keys(GESTURES) as readonly GestureName[];
