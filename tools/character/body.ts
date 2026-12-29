import { armSkin as skinOfArm, DOWN_ARM, FIST, handOf, OPEN, type Arm } from './limbs.ts';
import { mesh, paint, type Mesh } from './mesher.ts';
import {
  along,
  below,
  both,
  chain,
  cone,
  cut,
  ellipsoid,
  flip,
  grow,
  lerp,
  pair,
  smoothstep,
  sphere,
  union,
  type Sdf,
  type Vec,
} from './sdf.ts';
import { jointAt, type JointName } from './skeleton.ts';

export type Weights = Partial<Record<JointName, number>>;

export interface Part {
  name: string;
  mesh: Mesh;
  /** How much each joint moves a point. */
  weights: (x: number, y: number, z: number) => Weights;
  /** Shades a colour a little, 1 for not at all. */
  tint?: (x: number, y: number, z: number) => Vec;
  /** Whether the dark outline goes round it. */
  ink: boolean;
  /** How thick that outline is, 1 for the usual. Small shapes need a finer one. */
  outline?: (x: number, y: number, z: number) => number;
  /** Left out of the soft shadows, like the shining eyes. */
  bright?: boolean;
  /** Hair or a thing that not everybody wears: the game shows it only where it is asked for. */
  piece?: string;
}

const SKIN = '#b9783f';
const HAIR = '#1f1420';
const HAIR_GREY = '#8b8792';
const SUIT = '#22304f';
const SUIT_DARK = '#152038';
const SHIRT = '#ffffff';
const TIE = '#d9b23c';
const TROUSERS = '#1d2740';
const BELT = '#141018';
const FRAME = '#59606e';
const SHOE = '#17131a';
const SOLE = '#0b090c';

const only =
  (joint: JointName): Part['weights'] =>
  () => ({ [joint]: 1 });
/** One joint taking over from another; k is the share of the second. */
const blend = (a: JointName, b: JointName, k: number): Weights => ({ [a]: 1 - k, [b]: k });
const Y: Vec = [0, 1, 0];
const Z: Vec = [0, 0, 1];

// ---- Head

const skull = ellipsoid([0, 1.7, 0], [0.4, 0.395, 0.375]);
const jaw = ellipsoid([0, 1.525, 0.05], [0.29, 0.21, 0.265]);
const eyeAt = jointAt('eyeL');
const nose = union(
  0.03,
  ellipsoid([0, 1.595, 0.41], [0.062, 0.058, 0.062]),
  pair(sphere([0.043, 1.58, 0.385], 0.034)),
  cone([0, 1.6, 0.39], [0, 1.7, 0.345], 0.036, 0.02),
);
const ear = cut(
  0.02,
  ellipsoid([0.41, 1.63, -0.01], [0.052, 0.105, 0.08]),
  ellipsoid([0.462, 1.64, 0.012], [0.026, 0.066, 0.046]),
);
const face = union(
  0.05,
  cut(
    0.07,
    union(0.16, skull, jaw, pair(sphere([0.19, 1.545, 0.19], 0.135))),
    pair(sphere([eyeAt[0], eyeAt[1], 0.47], 0.1)),
  ),
  nose,
  sphere([0, 1.375, 0.185], 0.06),
);
const headSkin = union(0.03, face, pair(ear), cone([0, 1.16, -0.01], [0, 1.42, -0.01], 0.115, 0.115));

/** The front of the face at x, y: where eyes, brows and mouth sit. */
export function faceDepth(x: number, y: number): number {
  let z = 0.8;
  for (let i = 0; i < 60; i++) z -= Math.max(face(x, y, z), 0) * 0.8;
  return z;
}

const hair = union(
  0.045,
  cut(
    0.03,
    ellipsoid([0, 1.735, -0.035], [0.422, 0.408, 0.4]),
    // The hairline: high on the forehead, down to the neck behind the ears.
    below([0, 1.93, 0.2], [0, 1, -1.5]),
    pair(ellipsoid([0.43, 1.6, 0.02], [0.1, 0.13, 0.13])),
  ),
  // Short hair combed from a parting to one side, not standing high.
  chain(
    [
      [0.19, 2.03, 0.17],
      [-0.03, 2.075, 0.17],
      [-0.26, 1.99, 0.12],
    ],
    [0.05, 0.065, 0.04],
    0.05,
  ),
  ellipsoid([0.26, 1.98, 0.08], [0.09, 0.07, 0.14]),
);

// ---- Glasses

const lensAt = jointAt('pupilL');
const LENS = 0.122;
const frameZ = lensAt[2] + 0.062;
/** A thin frame, wider than it is high, with rounded corners. */
const rim: Sdf = (x, y, z) => {
  const across = Math.abs(Math.abs(x) - lensAt[0]) / (LENS * 1.06);
  const up = Math.abs(y - lensAt[1]) / (LENS * 0.8);
  const ring = ((across ** 4 + up ** 4) ** 0.25 - 1) * LENS * 0.85;
  return Math.hypot(ring, z - frameZ) - 0.0085;
};
const bridge = chain(
  [
    [-lensAt[0] + LENS * 0.95, lensAt[1] + 0.035, frameZ],
    [0, lensAt[1] + 0.06, frameZ + 0.012],
    [lensAt[0] - LENS * 0.95, lensAt[1] + 0.035, frameZ],
  ],
  [0.0105, 0.0105, 0.0105],
  0.01,
);
const temple = chain(
  [
    [lensAt[0] + LENS, lensAt[1] + 0.02, frameZ],
    [0.415, lensAt[1] + 0.03, 0.24],
    [0.45, lensAt[1] + 0.01, -0.01],
  ],
  [0.011, 0.011, 0.011],
  0.01,
);
const glasses = union(0.008, rim, bridge, pair(temple));

// ---- Shirt

const torso = union(
  0.1,
  ellipsoid([0, 0.87, 0.015], [0.27, 0.36, 0.222]),
  ellipsoid([0, 1.05, 0], [0.245, 0.17, 0.185]),
  pair(sphere([0.19, 1.13, 0], 0.1)),
);
const S = Math.SQRT1_2;
const shoulder = jointAt('upperArmL');
const elbow = jointAt('foreArmL');
const wrist = jointAt('handL');
const alongArm = (x: number, y: number) => (x - shoulder[0]) * S - (y - shoulder[1]) * S;
/** How far above the line of the arm. */
const overArm = (x: number, y: number) => (x - shoulder[0] + y - shoulder[1]) * S;
const SLEEVE_END = 0.185;
const sleeve = cone(along(shoulder, [DOWN_ARM, -0.04]), along(shoulder, [DOWN_ARM, 0.24]), 0.106, 0.128);
const sleeveOpen = cone(along(shoulder, [DOWN_ARM, 0.15]), along(shoulder, [DOWN_ARM, 0.3]), 0.068, 0.09);
const shirtSolid = union(0.06, torso, pair(both(0.012, sleeve, (x, y) => alongArm(x, y) - SLEEVE_END)));
const shirt = cut(
  0.012,
  both(0.03, shirtSolid, (_x, y, z) => 0.715 + z * 0.06 - y),
  pair(sleeveOpen),
  // Open round the neck.
  ellipsoid([0, 1.3, 0.05], [0.15, 0.13, 0.17]),
);

const collarFlap = chain(
  [
    [0.045, 1.215, 0.16],
    [0.125, 1.175, 0.195],
    [0.185, 1.215, 0.135],
  ],
  [0.024, 0.038, 0.02],
  0.015,
);
const collar = union(0.012, pair(collarFlap));

// ---- Trousers

/** The top of the trousers, from the thighs to the belt. */
const waist: Sdf = (x, y, z) => Math.max((Math.hypot(x, z / 0.84) - 0.232) * 0.86, y - 0.84, 0.6 - y);

// ---- Arms

const ARM: Arm = { shoulder, elbow, wrist, radii: [0.07, 0.058, 0.063, 0.044] };
const armSkin = skinOfArm(ARM);
const openHand = handOf(ARM, OPEN);
const fist = handOf(ARM, FIST);

/** The long sleeve of the jacket, from the shoulder to just short of the hand. */
const WRIST_AT = 0.45;
const longSleeve = both(
  0.012,
  chain([along(shoulder, [DOWN_ARM, -0.02]), elbow, wrist], [0.108, 0.082, 0.064], 0.03),
  (x, y) => alongArm(x, y) - WRIST_AT,
);

// ---- Legs and sandals. Others wear the same sandals.

const hipJoint = jointAt('thighL');
const knee = jointAt('shinL');
const ankle = jointAt('footL');
const FX = ankle[0] + 0.006;
const TOES: [x: number, z: number, r: number][] = [
  [-0.044, 0.2, 0.031],
  [-0.008, 0.208, 0.0235],
  [0.021, 0.2, 0.0215],
  [0.045, 0.186, 0.02],
  [0.066, 0.168, 0.0185],
];
const bareFoot = union(
  0.05,
  ellipsoid([FX, 0.066, 0.085], [0.07, 0.042, 0.105]),
  ellipsoid([FX - 0.002, 0.068, -0.025], [0.052, 0.045, 0.055]),
  cone([ankle[0], 0.13, -0.004], [FX, 0.075, 0.03], 0.048, 0.045),
);
export const foot = union(
  0.012,
  bareFoot,
  ...TOES.map(([x, z, r]) => cone([FX + x * 0.9, 0.055, z - 0.05], [FX + x, 0.026 + r, z], r, r)),
);
const legSkin = union(
  0.03,
  chain([along(hipJoint, [Y, -0.02]), knee], [0.098, 0.068]),
  chain([knee, along(knee, [Y, -0.08], [Z, -0.014]), along(ankle, [Y, 0.02])], [0.068, 0.074, 0.045], 0.03),
  sphere(along(knee, [Z, 0.026], [Y, 0.004]), 0.052),
  foot,
);
const outline = union(
  0.05,
  (x, _y, z) => Math.hypot(x - FX, z + 0.025) - 0.056,
  (x, _y, z) => Math.hypot(x - FX - 0.006, z - 0.14) - 0.082,
  (x, _y, z) => Math.max(Math.abs(x - FX) - 0.056, Math.abs(z - 0.05) - 0.08),
);
const footprint: Sdf = (x, y, z) => Math.max(outline(x, y, z), Math.abs(y - 0.014) - 0.004);
export const sole = grow(footprint, 0.0105);
/** On top of the foot, at x, z. */
const instep = (x: number, z: number): Vec => {
  let y = 0.3;
  for (let i = 0; i < 50; i++) y -= Math.max(foot(x, y, z), 0) * 0.8;
  return [x, y + 0.002, z];
};
/** From between the toes, over the foot, to one side of the sole. */
const strapTo = (side: number): Sdf => {
  const path = [0, 0.25, 0.5, 0.75, 1].map((k) => {
    const x = FX - 0.026 + (side * 0.066 + 0.026) * k ** 0.8;
    return instep(x, 0.176 - 0.14 * k);
  });
  path.push([FX + side * 0.076, 0.02, 0.02]);
  return chain(
    path,
    path.map(() => 0.0165),
    0.012,
  );
};
export const strap = union(0.015, strapTo(-1), strapTo(1), sphere(instep(FX - 0.026, 0.17), 0.022));

// ---- Face parts, moved by the moods

const EYE: Vec = [0.096, 0.1, 0.092];
const eyeWhite = ellipsoid(eyeAt, EYE);
const pupilAt = jointAt('pupilL');
const pupil = ellipsoid([pupilAt[0], pupilAt[1], pupilAt[2] - 0.006], [0.047, 0.054, 0.022]);
const shine = union(
  0,
  ellipsoid([pupilAt[0] + 0.022, pupilAt[1] + 0.028, pupilAt[2] + 0.012], [0.02, 0.023, 0.011]),
  ellipsoid([pupilAt[0] - 0.022, pupilAt[1] - 0.026, pupilAt[2] + 0.011], [0.01, 0.011, 0.008]),
);
const browAt = jointAt('browL');
const brow = chain(
  [
    [browAt[0] - 0.105, browAt[1] - 0.012, browAt[2] + 0.012],
    [browAt[0] - 0.01, browAt[1] + 0.022, browAt[2] + 0.004],
    [browAt[0] + 0.095, browAt[1] - 0.006, browAt[2] - 0.05],
  ],
  [0.031, 0.031, 0.013],
  0.02,
);
const mouthAt = jointAt('mouth');
/** Round below and flat above: a laugh. */
const smile = (rx: number, ry: number, rz: number, front = 0): Sdf =>
  cut(
    0.03,
    ellipsoid([0, mouthAt[1] + 0.03, mouthAt[2] + front], [rx, ry, rz]),
    ellipsoid([0, mouthAt[1] + 0.2, mouthAt[2]], [0.22, 0.13, 0.4]),
  );

// ---- Put together

const armWeights =
  (side: 'L' | 'R') =>
  (x: number, y: number, z: number): Weights => {
    const s = alongArm(Math.abs(x), y);
    const upper: JointName = `upperArm${side}`;
    const fore: JointName = `foreArm${side}`;
    const palmJoint: JointName = `hand${side}`;
    if (s < 0.12) return blend('chest', upper, smoothstep(-0.07, 0.07, s));
    if (s < 0.36) return blend(upper, fore, smoothstep(0.175, 0.305, s));
    if (side === 'R') return blend(fore, palmJoint, smoothstep(0.43, 0.49, s));
    const onThumb = z > 0.088 && s < 0.6;
    if (s < 0.53 || onThumb) return blend(fore, palmJoint, smoothstep(0.43, 0.49, s));
    if (s < 0.6) return blend(palmJoint, 'fingersL', smoothstep(0.55, 0.59, s));
    return blend('fingersL', 'fingertipsL', smoothstep(0.62, 0.66, s));
  };

const trunk = (y: number): Weights => {
  if (y < 0.91) return blend('hips', 'spine', smoothstep(0.74, 0.91, y));
  return blend('spine', 'chest', smoothstep(0.91, 1.05, y));
};
const shirtWeights = (x: number, y: number): Weights => {
  const at = Math.abs(x);
  // Only the sleeve follows the arm, not the side of the shirt below it.
  const k =
    smoothstep(-0.09, 0.09, alongArm(at, y)) *
    smoothstep(0.14, 0.27, at + Math.max(0, y - 1.12) * 0.3) *
    smoothstep(-0.2, -0.115, overArm(at, y));
  const w: Weights = {};
  for (const [joint, v] of Object.entries(trunk(y))) w[joint as JointName] = v * (1 - k);
  w[x > 0 ? 'upperArmL' : 'upperArmR'] = k;
  return w;
};
/** The waist of the trousers hangs from the hips and is pushed along by both thighs. */
const waistWeights = (x: number, y: number): Weights => {
  const cloth = smoothstep(0.76, 0.6, y) * 0.86;
  const left = smoothstep(-0.13, 0.13, x);
  return { hips: 1 - cloth, thighL: cloth * left, thighR: cloth * (1 - left) };
};
const legWeights =
  (side: 'L' | 'R') =>
  (_x: number, y: number): Weights => {
    if (y > 0.5) return blend(`thigh${side}`, 'hips', smoothstep(0.6, 0.7, y) * 0.6);
    if (y > 0.2) return blend(`shin${side}`, `thigh${side}`, smoothstep(0.3, 0.42, y));
    return blend(`foot${side}`, `shin${side}`, smoothstep(0.085, 0.15, y));
  };
const blush = (x: number, y: number, z: number): Vec => {
  const at = Math.abs(x);
  const cheek = Math.exp(-((at - 0.25) ** 2 + (y - 1.55) ** 2 + (z - 0.27) ** 2) / 0.006) * 0.8;
  const tip = Math.exp(-(at ** 2 + (y - 1.59) ** 2 + (z - 0.46) ** 2) / 0.003) * 0.5;
  const ears = smoothstep(0.42, 0.46, at) * 0.4;
  const k = Math.min(1, cheek + tip + ears);
  return [1 + k * 0.32, 1 - k * 0.12, 1 + k * 0.02];
};

const box = (x: [number, number], y: [number, number], z: [number, number]): [Vec, Vec] => [
  [x[0], y[0], z[0]],
  [x[1], y[1], z[1]],
];
const ARM_BOX = box([0.17, 0.84], [0.56, 1.26], [-0.12, 0.17]);
const handLine = (x: number, y: number) => lerp(1, 0.42, smoothstep(0.36, 0.5, alongArm(Math.abs(x), y)));
const mirrorBox = ([a, b]: [Vec, Vec]): [Vec, Vec] => [
  [-b[0], a[1], a[2]],
  [-a[0], b[1], b[2]],
];

/** Every solid that throws a soft shadow on the others. */
export const SOLIDS: Sdf = (x, y, z) => {
  const at = Math.abs(x);
  return Math.min(
    headSkin(x, y, z),
    hair(x, y, z),
    shirtSolid(x, y, z),
    waist(x, y, z),
    armSkin(at, y, z),
    legSkin(at, y, z),
    collar(x, y, z),
  );
};

export function sculpt(): Part[] {
  const parts: Part[] = [];
  const add = (
    name: string,
    f: Sdf,
    [min, max]: [Vec, Vec],
    cell: number,
    color: string,
    weights: Part['weights'],
    more: Partial<Part> & { colors?: (m: Mesh) => void; keep?: number } = {},
  ) => {
    const { colors, keep = 0.22, ...rest } = more;
    const m = mesh(f, min, max, cell, color, keep);
    colors?.(m);
    parts.push({ name, mesh: m, weights, ink: true, ...rest });
  };

  add(
    'head',
    headSkin,
    box([-0.5, 0.5], [1.1, 2.14], [-0.42, 0.52]),
    0.031,
    SKIN,
    (_x, y) => {
      if (y > 1.4) return { head: 1 };
      return y > 1.26
        ? blend('neck', 'head', smoothstep(1.28, 1.4, y))
        : blend('chest', 'neck', smoothstep(1.16, 1.26, y));
    },
    { tint: blush },
  );
  add('hair', hair, box([-0.5, 0.5], [1.4, 2.26], [-0.5, 0.42]), 0.028, HAIR, only('head'), {
    colors: (m) => {
      const atTemple: Sdf = (x, y, z) => Math.max(0.27 - Math.abs(x), y - 1.93, -0.24 - z);
      paint(m, HAIR_GREY, atTemple, -1, 0);
    },
  });
  add('glasses', glasses, box([-0.49, 0.49], [1.5, 1.9], [-0.05, 0.62]), 0.0095, FRAME, only('head'), {
    keep: 0.22,
    bright: true,
    outline: () => 0.3,
  });

  add('shirt', shirt, box([-0.52, 0.52], [0.62, 1.32], [-0.26, 0.3]), 0.022, SUIT, shirtWeights, {
    keep: 0.24,
    colors: (m) => {
      // The front of the shirt shows in a V between the two sides of the jacket, with the tie down its middle.
      const vee: Sdf = (x, y) => Math.abs(x) - (y - 0.86) * 0.34;
      const front = (_x: number, _y: number, z: number) => z > 0.06;
      paint(m, SUIT_DARK, vee, -1, 0.04, front);
      paint(m, SHIRT, vee, -1, 0, front);
      paint(m, TIE, (x, y) => Math.max(Math.abs(x) - 0.028 - (1.14 - y) * 0.05, 0.9 - y), -1, 0, front);
    },
  });
  for (const side of ['L', 'R'] as const) {
    const sleeveOf = side === 'L' ? longSleeve : flip(longSleeve);
    add(`sleeve${side}`, sleeveOf, side === 'L' ? ARM_BOX : mirrorBox(ARM_BOX), 0.014, SUIT, armWeights(side), {
      keep: 0.16,
      outline: handLine,
      // The white cuff of the shirt.
      colors: (m) => paint(m, SHIRT, (x, y) => alongArm(Math.abs(x), y), WRIST_AT - 0.03),
    });
  }
  add(
    'collar',
    collar,
    box([-0.24, 0.24], [1.12, 1.28], [0.08, 0.26]),
    0.012,
    SHIRT,
    (_x, y) => blend('chest', 'neck', smoothstep(1.17, 1.3, y) * 0.5),
    { outline: () => 0.6 },
  );

  add('waist', waist, box([-0.28, 0.28], [0.56, 0.88], [-0.24, 0.24]), 0.024, TROUSERS, waistWeights, {
    keep: 0.26,
    colors: (m) => paint(m, BELT, (_x, y) => y, 0.79, 0.84),
  });

  add('handL', openHand, ARM_BOX, 0.0105, SKIN, armWeights('L'), { keep: 0.13, outline: handLine });
  add('handR', flip(fist), mirrorBox(ARM_BOX), 0.0105, SKIN, armWeights('R'), { keep: 0.13, outline: handLine });

  const LEG_BOX = box([0.0, 0.24], [0.0, 0.72], [-0.13, 0.26]);
  for (const side of ['L', 'R'] as const) {
    const turn = (f: Sdf) => (side === 'L' ? f : flip(f));
    const place = side === 'L' ? LEG_BOX : mirrorBox(LEG_BOX);
    const [low, high] = place;
    add(`leg${side}`, turn(legSkin), place, 0.013, SKIN, legWeights(side), {
      keep: 0.13,
      outline: (_x, y) => lerp(0.42, 1, smoothstep(0.1, 0.24, y)),
      colors: (m) => paint(m, TROUSERS, (_x, y) => y, 0.14),
    });
    add(
      `sole${side}`,
      turn(sole),
      [
        [low[0], -0.02, low[2]],
        [high[0], 0.06, high[2]],
      ],
      0.018,
      SHOE,
      only(`foot${side}`),
      {
        outline: () => 0.6,
        colors: (m) => paint(m, SOLE, (_x, y) => y, -1, 0.012),
      },
    );
    add(
      `shoe${side}`,
      turn(both(0.01, grow(foot, 0.013), (_x, y) => y - 0.135)),
      [
        [low[0], -0.01, low[2]],
        [high[0], 0.17, high[2]],
      ],
      0.012,
      SHOE,
      only(`foot${side}`),
      { keep: 0.16, outline: () => 0.6 },
    );

    const sx = side === 'L' ? 1 : -1;
    const at = (c: Vec, r: number): [Vec, Vec] => [
      [sx * c[0] - r, c[1] - r, c[2] - r],
      [sx * c[0] + r, c[1] + r, c[2] + r],
    ];
    add(`eye${side}`, turn(eyeWhite), at(eyeAt, 0.17), 0.03, '#ffffff', only(`eye${side}`), {
      bright: true,
      keep: 0.6,
      outline: () => 0.6,
    });
    add(`pupil${side}`, turn(pupil), at(pupilAt, 0.09), 0.0155, '#3a1c10', only(`pupil${side}`), {
      ink: false,
      bright: true,
      keep: 0.5,
      colors: (m) => paint(m, '#120a0d', (x, y) => Math.hypot((x - sx * pupilAt[0]) * 1.05, y - pupilAt[1]), -1, 0.043),
    });
    // The light falls on both eyes from the same side.
    const shift = 2 * pupilAt[0];
    add(
      `shine${side}`,
      side === 'L' ? shine : (x, y, z) => shine(x + shift, y, z),
      at(pupilAt, 0.06),
      0.0085,
      '#ffffff',
      only(`pupil${side}`),
      { ink: false, bright: true, keep: 0.5 },
    );
    add(`brow${side}`, turn(brow), at(browAt, 0.15), 0.019, HAIR, only(`brow${side}`), { ink: false });
  }

  const mouthBox = box([-0.2, 0.2], [1.32, 1.6], [0.24, 0.5]);
  add('lips', smile(0.118, 0.1, 0.05, -0.012), mouthBox, 0.017, '#3b0d16', only('mouth'), {
    ink: false,
    bright: true,
  });
  add('mouth', smile(0.104, 0.086, 0.05), mouthBox, 0.017, '#7c1426', only('mouth'), {
    ink: false,
    bright: true,
    colors: (m) => {
      paint(m, '#ff6f80', (x, y) => Math.hypot(x * 0.8, y - mouthAt[1] + 0.085), -1, 0.062);
      paint(m, '#ffffff', (x, y) => y - mouthAt[1] - x * x * 1.2, 0.012);
    },
  });
  return parts;
}
