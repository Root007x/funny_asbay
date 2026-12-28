import { mesh, paint, type Mesh } from './mesher.ts';
import {
  along,
  below,
  block,
  both,
  chain,
  cone,
  cut,
  ellipsoid,
  flip,
  grow,
  lerp,
  pair,
  shell,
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
}

const SKIN = '#b9783f';
const HAIR = '#1f1420';
const SHIRT = '#ffcf1c';
const TRIM = '#ff7f1a';
const LUNGI = '#1c69cc';
const LUNGI_LIGHT = '#eef3ff';
const LUNGI_DARK = '#0f3f88';
const RED = '#e02239';
const CREAM = '#fff4dc';
const LEATHER = '#6e3418';
const SOLE = '#3a1d12';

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
    pair(sphere([eyeAt[0], eyeAt[1], 0.455], 0.12)),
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

// The band is tied round the head, higher in front than at the back.
const BAND_TILT: Vec = [0, 1, -0.2];
const bandHeight = below([0, 1.905, 0], BAND_TILT);
const roundHead = union(0.1, skull, ellipsoid([0, 1.72, -0.04], [0.405, 0.4, 0.375]));
const headband = both(0.02, shell(roundHead, 0.026, 0.05), (x, y, z) => Math.abs(bandHeight(x, y, z)) - 0.058);

const tuft = (from: Vec, mid: Vec, to: Vec, r: number): Sdf => chain([from, mid, to], [r, r * 0.72, 0.012], 0.03);
const hair = union(
  0.045,
  cut(
    0.03,
    ellipsoid([0, 1.735, -0.035], [0.422, 0.408, 0.4]),
    // The hairline: high on the forehead, down to the neck behind the ears.
    below([0, 1.9, 0.2], [0, 1, -1.5]),
    pair(ellipsoid([0.43, 1.6, 0.02], [0.1, 0.13, 0.13])),
  ),
  tuft([0, 2.02, 0.05], [0.03, 2.2, 0.12], [0.12, 2.29, 0.26], 0.13),
  tuft([0.12, 2.0, 0.02], [0.2, 2.15, 0.08], [0.33, 2.2, 0.17], 0.115),
  tuft([-0.12, 2.0, 0.04], [-0.17, 2.17, 0.11], [-0.13, 2.27, 0.24], 0.115),
  tuft([-0.2, 1.97, -0.02], [-0.31, 2.1, 0.02], [-0.42, 2.13, 0.1], 0.105),
  tuft([0.02, 2.02, -0.12], [0.08, 2.2, -0.16], [0.18, 2.26, -0.2], 0.115),
  tuft([-0.12, 1.99, -0.16], [-0.19, 2.15, -0.23], [-0.2, 2.18, -0.36], 0.11),
  tuft([0.2, 1.93, -0.16], [0.32, 2.03, -0.22], [0.42, 2.03, -0.28], 0.1),
);

const knotAt = jointAt('tails');
const tail = (side: number, long: number): Sdf => {
  const path: Vec[] = [
    knotAt,
    [side * 0.07, 1.74, -0.5],
    [side * 0.1, 1.74 - long * 0.5, -0.53],
    [side * 0.13, 1.74 - long, -0.565],
  ];
  // Flat cloth: thin from front to back.
  const round = chain(path, [0.03, 0.05, 0.058, 0.062], 0.02);
  const middle = chain(path, [0, 0, 0, 0], 0.02);
  return both(0.015, round, (x, y, z) => {
    const d = middle(x, y, z);
    return (
      Math.abs(z - (-0.42 - smoothstep(1.82, 1.74, y) * 0.08 - (1.74 - Math.min(y, 1.74)) * 0.22)) - 0.016 + d * 0.05
    );
  });
};
const bandTails = union(0.012, ellipsoid(knotAt, [0.062, 0.055, 0.045]), tail(1, 0.3), tail(-1, 0.23));

// ---- Shirt and gamchha

const torso = union(
  0.1,
  ellipsoid([0, 0.87, 0.015], [0.27, 0.36, 0.222]),
  ellipsoid([0, 1.05, 0], [0.245, 0.17, 0.185]),
  pair(sphere([0.19, 1.13, 0], 0.1)),
);
/** Along the left arm, toward the palm, and toward the thumb. */
const S = Math.SQRT1_2;
const DOWN_ARM: Vec = [S, -S, 0];
const PALM: Vec = [-S, -S, 0];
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

const scarfRing: Sdf = (x, y, z) => {
  const ring = Math.hypot(x / 1.12, z + 0.005) - 0.165;
  const dip = y - 1.215 + z * 0.35 + Math.abs(x) * 0.12;
  const fold = Math.sin(Math.atan2(z, x) * 7 + dip * 60) * 0.006;
  return Math.hypot(ring, dip * 0.8) - 0.056 - fold;
};
const drape = (side: number, from: number, to: number): Sdf => {
  const front = grow(shirtSolid, 0.022);
  return (x, y, z) => {
    const middle = side * (0.105 + (1.15 - y) * 0.1);
    const fold = Math.cos((x - middle) * 75) * 0.006;
    const cloth = Math.abs(front(x, y, z) - 0.004 - fold) - 0.017;
    const width = Math.abs(x - middle) - 0.062 - (1.15 - y) * 0.03;
    return -Math.min(-Math.max(cloth, width, y - from, to - y), z + 0.02);
  };
};
const gamchha = union(0.03, scarfRing, drape(1, 1.2, 0.86), drape(-1, 1.2, 0.95));

// ---- Lungi

/** 0 at the waist, 1 at the hem. */
const downLungi = (y: number) => (0.83 - y) / 0.43;
const lungiOuter: Sdf = (x, y, z) => {
  const k = downLungi(y);
  const angle = Math.atan2(z, x);
  const fold = (Math.cos(angle * 9 + 0.6) * 0.5 + Math.cos(angle * 5) * 0.5) * 0.017 * smoothstep(0.1, 1, k);
  const r = 0.208 + Math.sin(Math.min(1, Math.max(0, k)) * 1.45) * 0.092 + fold;
  return Math.max((Math.hypot(x, z / 0.84) - r) * 0.86, y - 0.83, 0.4 - y);
};
const lungi = cut(0.012, lungiOuter, (x, y, z) => Math.max(lungiOuter(x, Math.max(y, 0.5), z) + 0.042, y - 0.56));

// ---- Arms

const armSkin = union(
  0.03,
  chain([along(shoulder, [DOWN_ARM, 0.02]), elbow], [0.07, 0.058]),
  chain([elbow, along(elbow, [DOWN_ARM, 0.07]), wrist], [0.058, 0.063, 0.044], 0.03),
);
const palm = block(along(wrist, [DOWN_ARM, 0.058], [PALM, 0.004]), [0.066, 0.034, 0.081], 0.032, [DOWN_ARM, PALM, Z]);
const FINGERS = [0.063, 0.0215, -0.0205, -0.061];
const FINGER_LENGTH = [0.94, 1.06, 1, 0.82];
/** A hand from its fingers' bends, each given as [down the arm, toward the palm]. */
const hand = (bends: [number, number][], thumb: [number, number, number][]): Sdf =>
  union(
    0.026,
    armSkin,
    palm,
    // The fingers touch, but do not melt into one another.
    union(
      0.004,
      ...FINGERS.map((z, i) =>
        chain(
          bends.map(([d, n]) =>
            along(wrist, [DOWN_ARM, 0.105 + (d - 0.105) * FINGER_LENGTH[i]], [PALM, n], [Z, z * (1 + (d - 0.1) * 0.8)]),
          ),
          bends.map((_, b) => 0.0245 - b * 0.0014),
          0.006,
        ),
      ),
    ),
    chain(
      thumb.map(([d, n, z]) => along(wrist, [DOWN_ARM, d], [PALM, n], [Z, z])),
      [0.034, 0.03, 0.026],
      0.008,
    ),
  );
const openHand = hand(
  [
    [0.105, 0],
    [0.158, 0.008],
    [0.198, 0.03],
    [0.222, 0.062],
  ],
  [
    [0.025, 0.012, 0.055],
    [0.07, 0.04, 0.105],
    [0.12, 0.056, 0.118],
  ],
);
const fist = hand(
  [
    [0.105, 0],
    [0.15, 0.022],
    [0.158, 0.082],
    [0.112, 0.124],
    [0.062, 0.108],
  ],
  [
    [0.025, 0.014, 0.055],
    [0.045, 0.066, 0.102],
    [0.085, 0.124, 0.082],
  ],
);

// ---- Legs and sandals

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
const foot = union(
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
const sole = grow(footprint, 0.0105);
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
const strap = union(0.015, strapTo(-1), strapTo(1), sphere(instep(FX - 0.026, 0.17), 0.022));

// ---- Face parts, moved by the moods

const EYE: Vec = [0.128, 0.142, 0.1];
const eyeWhite = ellipsoid(eyeAt, EYE);
const pupilAt = jointAt('pupilL');
const pupil = ellipsoid([pupilAt[0], pupilAt[1], pupilAt[2] - 0.006], [0.062, 0.072, 0.024]);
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
/** The cloth hangs from the hips and is pushed along by both thighs. */
const lungiWeights = (x: number, y: number): Weights => {
  const cloth = smoothstep(0.7, 0.5, y) * 0.86;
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
    lungiOuter(x, y, z),
    armSkin(at, y, z),
    legSkin(at, y, z),
    gamchha(x, y, z),
    headband(x, y, z),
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
  add('hair', hair, box([-0.5, 0.5], [1.4, 2.36], [-0.5, 0.42]), 0.034, HAIR, only('head'));
  add('headband', headband, box([-0.5, 0.5], [1.7, 2.12], [-0.5, 0.5]), 0.03, RED, only('head'), {
    outline: () => 0.8,
    colors: (m) => paint(m, CREAM, bandHeight, -0.014, 0.014),
  });
  add(
    'tails',
    bandTails,
    box([-0.25, 0.25], [1.38, 1.9], [-0.66, -0.34]),
    0.017,
    RED,
    (_x, y) => blend('tails', 'head', smoothstep(1.76, 1.82, y)),
    { outline: () => 0.7, colors: (m) => paint(m, CREAM, (_x, y) => y, 1.515, 1.545) },
  );

  add('shirt', shirt, box([-0.52, 0.52], [0.62, 1.32], [-0.26, 0.3]), 0.026, SHIRT, shirtWeights, {
    colors: (m) => {
      // The hem of the sleeves, but not the belly, which is as far along the arm.
      paint(
        m,
        TRIM,
        (x, y) => Math.min(alongArm(Math.abs(x), y) - SLEEVE_END + 0.036, (overArm(Math.abs(x), y) + 0.16) * 3),
        0,
      );
      paint(m, TRIM, (_x, y, z) => z * 0.06 - y, -0.755);
    },
  });
  add(
    'gamchha',
    gamchha,
    box([-0.32, 0.32], [0.8, 1.36], [-0.28, 0.34]),
    0.02,
    RED,
    (x, y) => {
      if (y > 1.17) return blend('chest', 'neck', smoothstep(1.17, 1.3, y) * 0.5);
      return shirtWeights(x * 0.5, y);
    },
    {
      outline: () => 0.7,
      colors: (m) => {
        for (const y of [0.9, 0.99, 1.08]) paint(m, CREAM, (_x, at) => at, y - 0.011, y + 0.011);
        paint(m, CREAM, (_x, y, z) => y - 1.215 + z * 0.35, 0.012, 0.034);
      },
    },
  );

  add('lungi', lungi, box([-0.36, 0.36], [0.36, 0.86], [-0.32, 0.32]), 0.024, LUNGI, lungiWeights, {
    keep: 0.26,
    colors: (m) => {
      const height: Sdf = (_x, y) => y;
      paint(m, LUNGI_LIGHT, height, 0.505, 0.566);
      paint(m, LUNGI_DARK, height, 0.6, 0.64);
      paint(m, LUNGI_LIGHT, height, 0.43, 0.456);
    },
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
    });
    add(
      `sole${side}`,
      turn(sole),
      [
        [low[0], -0.02, low[2]],
        [high[0], 0.06, high[2]],
      ],
      0.018,
      LEATHER,
      only(`foot${side}`),
      {
        outline: () => 0.6,
        colors: (m) => paint(m, SOLE, (_x, y) => y, -1, 0.012),
      },
    );
    add(
      `strap${side}`,
      turn(strap),
      [
        [low[0], 0, low[2]],
        [high[0], 0.16, high[2]],
      ],
      0.0095,
      RED,
      only(`foot${side}`),
      { keep: 0.25, outline: () => 0.35 },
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
  add('lips', smile(0.15, 0.132, 0.05, -0.012), mouthBox, 0.017, '#3b0d16', only('mouth'), {
    ink: false,
    bright: true,
  });
  add('mouth', smile(0.133, 0.116, 0.05), mouthBox, 0.017, '#7c1426', only('mouth'), {
    ink: false,
    bright: true,
    colors: (m) => {
      paint(m, '#ff6f80', (x, y) => Math.hypot(x * 0.8, y - mouthAt[1] + 0.085), -1, 0.062);
      paint(m, '#ffffff', (x, y) => y - mouthAt[1] - x * x * 1.2, 0.012);
    },
  });
  return parts;
}
