/** Faces. Everything is modelled on a head at the player's place; see Sculptor. */
import { paint } from '../mesher.ts';
import {
  below,
  both,
  chain,
  cone,
  cut,
  ellipsoid,
  flip,
  grow,
  pair,
  smoothstep,
  sphere,
  union,
  type Sdf,
  type Vec,
} from '../sdf.ts';
import { blend, box, HEAD_BASE, only, Sculptor, type Build, type FaceJoints } from './Sculptor.ts';

interface Eye {
  /** On the figure's left; the other one mirrors it. */
  at: Vec;
  r: Vec;
  /** Another size for the figure's right eye. */
  right?: number;
  pupil?: number;
  iris: string;
  /** How far the lid hangs down, 0 to 1, and how much it slopes outward. */
  lid?: number;
  slope?: number;
}
interface Brow {
  /** From the nose outward: x, y and thickness. */
  path: readonly (readonly [x: number, y: number, r: number])[];
  color: string;
}
export type MouthKind = 'grin' | 'grimace' | 'smirk' | 'slack' | 'wail' | 'buck';

export interface HeadSpec {
  /** Skull, jaw and cheeks, melted into one. */
  shape: Sdf;
  nose: Sdf;
  /** The left ear. */
  ear: { at: Vec; r: Vec };
  neck: number;
  skin: string;
  eye: Eye;
  brow: Brow;
  mouth: { y: number; kind: MouthKind; size?: number };
  /** Shades of the skin beside the blush, as for a beard shaved long ago. */
  beard?: number;
  blush?: number;
}

/** The front of a shape at x, y. */
export function depthAt(f: Sdf, x: number, y: number): number {
  let z = 0.8;
  for (let i = 0; i < 70; i++) z -= Math.max(f(x, y, z), 0) * 0.8;
  return z;
}

const LIPS = '#3b0d16';
const INSIDE = '#7c1426';
const TONGUE = '#ff6f80';
const TEETH = '#ffffff';

/** Colours part of a mouth, in the same space as its shape. */
type Painter = (
  color: string,
  at: (x: number, y: number) => number,
  from: number,
  to?: number,
  where?: (x: number, y: number) => boolean,
) => void;
/** A flat shape, as thick as every mouth. */
const flat =
  (f: (x: number, y: number) => number): Sdf =>
  (x, y, z) =>
    Math.max(f(x, y), Math.abs(z) - 0.042) * 0.85;
const wavy = (x: number, y: number) => y + x * x * 1.6 - 0.012;
const curled = (x: number, y: number) => y + 0.018 - 0.3 * x - 2.6 * x * x;

/** The mouths, about a middle at 0, 0 on the face. Each mood stretches them. */
const MOUTHS: Record<MouthKind, { shape: (by: number) => Sdf; colors: (paint: Painter) => void }> = {
  // Round below and flat above: a laugh.
  grin: {
    shape: (by) =>
      cut(0.03, ellipsoid([0, 0.03, 0], [0.135 + by, 0.115 + by, 0.05]), ellipsoid([0, 0.2, 0], [0.24, 0.13, 0.4])),
    colors: (paint) => {
      paint(TONGUE, (x, y) => Math.hypot(x * 0.8, y + 0.085), -1, 0.062);
      paint(TEETH, (x, y) => y - x * x * 1.2, 0.012);
    },
  },
  // Clenched teeth, all of them showing.
  grimace: {
    shape: (by) =>
      flat((x, y) => {
        const bend = wavy(x, y) + Math.cos(x * 34) * 0.009;
        return Math.hypot(Math.max(Math.abs(x) - 0.085, 0), Math.max(Math.abs(bend) - 0.024, 0)) - 0.03 - by;
      }),
    colors: (paint) => {
      paint(TEETH, wavy, -0.048, 0.048);
      paint(LIPS, wavy, -0.004, 0.004);
      for (const at of [-0.078, -0.039, 0, 0.039, 0.078]) paint(LIPS, (x) => x - at, -0.003, 0.003);
    },
  },
  // Up at one side, with a flash of teeth.
  smirk: {
    shape: (by) => {
      const lips = chain(
        [
          [-0.1, -0.01, 0],
          [-0.02, -0.022, 0],
          [0.06, 0.01, 0],
          [0.122, 0.064, 0],
        ],
        [0.01 + by, 0.034 + by, 0.042 + by, 0.012 + by],
        0.03,
      );
      return flat((x, y) => lips(x, y, 0));
    },
    colors: (paint) => paint(TEETH, curled, -0.012),
  },
  // Hangs open.
  slack: {
    shape: (by) => ellipsoid([0, -0.01, 0], [0.078 + by, 0.062 + by, 0.05]),
    colors: (paint) => paint(TONGUE, (x, y) => Math.hypot(x * 0.9, y + 0.06), -1, 0.05),
  },
  // Wide at the bottom, as in a tragedy.
  wail: {
    shape: (by) =>
      union(
        0.06,
        ellipsoid([0, 0.035, 0], [0.08 + by, 0.07 + by, 0.05]),
        ellipsoid([0, -0.055, 0], [0.128 + by, 0.062 + by, 0.05]),
      ),
    colors: (paint) => {
      paint(TONGUE, (x, y) => Math.hypot(x * 0.62, y + 0.098), -1, 0.052);
      paint(TEETH, (x, y) => y + x * x * 2, 0.066);
    },
  },
  // Two big front teeth.
  buck: {
    shape: (by) =>
      union(
        0.03,
        ellipsoid([0, 0, 0], [0.1 + by, 0.045 + by, 0.05]),
        ellipsoid([0, -0.035, 0], [0.056 + by, 0.04 + by, 0.05]),
      ),
    colors: (paint) => {
      paint(
        TEETH,
        (x) => x,
        -0.045,
        0.045,
        (_x, y) => y > -0.055,
      );
      paint(
        LIPS,
        (x) => x,
        -0.003,
        0.003,
        (_x, y) => y > -0.055,
      );
      paint(INSIDE, (_x, y) => y, -1, -0.055);
    },
  },
};

export interface Head {
  sculptor: Sculptor;
  /** On the face at x, y, and so far out from it. */
  on: (x: number, y: number, out?: number) => Vec;
  /** The skull without nose and ears: hats and hair fit round it. */
  shape: Sdf;
}

const EAR_HOLLOW: Vec = [0.05, 0.01, 0.022];

/** Starts a figure with its head: skin, eyes, brows and mouth. */
export function headOf(build: Build, spec: HeadSpec): Head {
  const { shape, nose, ear, skin, eye, brow, mouth, neck } = spec;
  const [ex, ey] = eye.at;
  const socket = (x: number, k: number) => sphere([x, ey, eye.at[2] + eye.r[2] * 1.3], eye.r[0] * 0.93 * k);
  const rightEye = eye.right ?? 1;
  const smooth = union(0.05, cut(0.07, shape, socket(ex, 1), socket(-ex, rightEye)), nose);
  const face = depthAt.bind(null, smooth);
  const on = (x: number, y: number, out = 0): Vec => [x, y, face(x, y) + out];
  const eyeFront = eye.at[2] + eye.r[2];
  const browAt = (side: 1 | -1): Vec => {
    const [x, y] = brow.path[Math.floor(brow.path.length / 2)];
    return [side * x, y, Math.max(face(x, y), eyeFront - 0.05) + 0.012];
  };
  const pupilAhead = eye.r[2] * 0.9;
  const joints: FaceJoints = {
    eyeL: eye.at,
    eyeR: [-ex, ey, eye.at[2]],
    pupil: pupilAhead,
    browL: browAt(1),
    browR: browAt(-1),
    mouth: on(0, mouth.y, -0.004),
    tails: [0, 1.8, -0.4],
  };
  const s = new Sculptor(build, joints);

  const earShape = cut(
    0.02,
    ellipsoid(ear.at, ear.r),
    ellipsoid(
      [ear.at[0] + EAR_HOLLOW[0], ear.at[1] + EAR_HOLLOW[1], ear.at[2] + EAR_HOLLOW[2]],
      [ear.r[0] * 0.5, ear.r[1] * 0.63, ear.r[2] * 0.58],
    ),
  );
  const bottom = s.toHead([0, build.neck - 0.1, 0])[1];
  const headSkin = union(0.03, smooth, pair(earShape), cone([0, bottom, -0.01], [0, 1.44, -0.01], neck * 1.08, neck));
  const { beard = 0, blush = 1 } = spec;
  s.shadeHead(headSkin);
  s.addHead(
    'head',
    headSkin,
    box([-0.62, 0.62], [Math.min(bottom - 0.08, 1.1), 2.24], [-0.46, 0.66]),
    0.03,
    skin,
    (_x, y) => {
      const neckY = s.toHead([0, build.neck, 0])[1];
      if (y > HEAD_BASE + 0.03) return blend('neck', 'head', smoothstep(HEAD_BASE - 0.04, HEAD_BASE + 0.07, y));
      return y > neckY + 0.02
        ? blend('neck', 'head', smoothstep(HEAD_BASE - 0.04, HEAD_BASE + 0.07, y))
        : blend('chest', 'neck', smoothstep(neckY - 0.08, neckY + 0.02, y));
    },
    {
      tint: (x, y, z) => {
        const at = Math.abs(x);
        const cheek = Math.exp(-((at - 0.24) ** 2 + (y - 1.55) ** 2 + (z - 0.26) ** 2) / 0.007) * 0.8;
        const ears = smoothstep(ear.at[0] - 0.01, ear.at[0] + 0.04, at) * 0.4;
        const tip = Math.exp(-(nose(x, y, z) + 0.01) / 0.02) * (z > 0.3 ? 0.4 : 0);
        const k = Math.min(1, cheek + ears + tip) * blush;
        const shaved = beard * smoothstep(1.62, 1.5, y) * smoothstep(1.33, 1.4, y) * smoothstep(-0.12, 0.08, z);
        return [
          (1 + k * 0.32) * (1 - shaved * 0.42),
          (1 - k * 0.12) * (1 - shaved * 0.36),
          (1 + k * 0.02) * (1 - shaved * 0.16),
        ];
      },
    },
  );

  // ---- What the moods move
  for (const side of ['L', 'R'] as const) {
    const right = side === 'R';
    const k = right ? rightEye : 1;
    const sx = right ? -1 : 1;
    const turned = (f: Sdf) => (right ? flip(f) : f);
    const near = ([x, y, z]: Vec, r: number): [Vec, Vec] =>
      box([sx * x - r, sx * x + r], [y - r, y + r], [z - r, z + r]);
    const r: Vec = [eye.r[0] * k, eye.r[1] * k, eye.r[2] * k];
    const most = Math.max(...r) + 0.04;
    s.addHead(`eye${side}`, turned(ellipsoid(eye.at, r)), near(eye.at, most), 0.032, '#ffffff', only(`eye${side}`), {
      ...{ bright: true, keep: 0.6, outline: () => 0.6 },
    });
    if (eye.lid) {
      const { lid, slope = 0 } = eye;
      const lidShape = both(
        0.012,
        ellipsoid(eye.at, [r[0] + 0.017, r[1] + 0.017, r[2] + 0.021]),
        below([ex, ey + r[1] * (1 - 2 * lid), 0], [slope, -1, 0.12]),
      );
      s.addHead(`lid${side}`, turned(lidShape), near(eye.at, most), 0.026, skin, only(`eye${side}`), {
        ...{ keep: 0.4, outline: () => 0.12, tint: () => [0.86, 0.8, 0.84] },
      });
    }
    const p = (eye.pupil ?? 1) * k;
    const at: Vec = [ex, ey, eye.at[2] + pupilAhead * k];
    // Its joint lies where the bigger eye has its front.
    s.addHead(
      `pupil${side}`,
      turned(ellipsoid([at[0], at[1], at[2] - 0.004], [0.062 * p, 0.072 * p, 0.024])),
      near(at, 0.1 * Math.max(1, p)),
      0.018,
      eye.iris,
      only(`pupil${side}`),
      {
        ...{ ink: false, bright: true, keep: 0.5 },
        colors: (m) => paint(m, '#120a0d', (x, y) => Math.hypot((x - sx * ex) * 1.05, y - ey), -1, 0.043 * p),
      },
    );
    // The light falls on both eyes from the same side.
    const cx = sx * ex;
    const shine = union(
      0,
      ellipsoid([cx + 0.022 * p, ey + 0.028 * p, at[2] + 0.014], [0.02 * p, 0.023 * p, 0.011]),
      ellipsoid([cx - 0.022 * p, ey - 0.026 * p, at[2] + 0.013], [0.01 * p, 0.011 * p, 0.008]),
    );
    s.addHead(`shine${side}`, shine, near(at, 0.06 * Math.max(1, p)), 0.0095, '#ffffff', only(`pupil${side}`), {
      ink: false,
      bright: true,
      keep: 0.5,
    });

    const path = brow.path.map(([x, y]): Vec => [
      x,
      y,
      Math.max(face(x, y), x < ex + eye.r[0] * 0.6 ? eyeFront - 0.06 : 0) + 0.012,
    ]);
    const [bx, by, bz] = browAt(1);
    s.addHead(
      `brow${side}`,
      turned(
        chain(
          path,
          brow.path.map(([, , t]) => t),
          0.02,
        ),
      ),
      near([bx, by, bz], 0.2),
      0.02,
      brow.color,
      only(`brow${side}`),
      { ink: false },
    );
  }

  const { size = 1 } = mouth;
  const { shape: mouthShape, colors } = MOUTHS[mouth.kind];
  const [, my, mz] = joints.mouth;
  // The lips follow the round of the face.
  const curved =
    (f: Sdf, out: number): Sdf =>
    (x, y, z) =>
      f(x / size, (y - my) / size, z - (Math.min(mz, face(x, my)) - mz) * 0.7 - mz - out) * Math.min(1, size) * 0.9;
  const mouthBox = box([-0.2 * size, 0.2 * size], [my - 0.16 * size, my + 0.16 * size], [mz - 0.16, mz + 0.09]);
  s.addHead('lips', curved(mouthShape(0.016), -0.012), mouthBox, 0.017, LIPS, only('mouth'), {
    ink: false,
    bright: true,
    keep: 0.25,
  });
  s.addHead('mouth', curved(mouthShape(0), 0), mouthBox, 0.015, INSIDE, only('mouth'), {
    ...{ ink: false, bright: true, keep: 0.16 },
    colors: (m) =>
      colors((color, f, from, to, where) =>
        paint(
          m,
          color,
          (x, y) => f(x / size, (y - my) / size),
          from,
          to,
          where && ((x, y) => where(x / size, (y - my) / size)),
        ),
      ),
  });
  return { sculptor: s, on, shape };
}

// ---- Hair

export const tuft = (from: Vec, mid: Vec, to: Vec, r: number, end = 0.012): Sdf =>
  chain([from, mid, to], [r, r * 0.72, end], 0.03);

/** Hair that lies on the head down to a hairline, which rises from the neck to the forehead. */
export function capOfHair({ shape }: Head, thick: number, front: Vec, slope: Vec, ear: Vec): Sdf {
  return cut(0.03, grow(shape, thick), below(front, slope), pair(ellipsoid(ear, [0.12, 0.13, 0.12])));
}

export const HAIR_BOX = box([-0.72, 0.72], [1.1, 2.66], [-0.72, 0.62]);

/** One of the ways to wear the hair. */
export function addHair(
  s: Sculptor,
  piece: string,
  f: Sdf,
  color: string,
  more: { cell?: number; keep?: number } = {},
): void {
  s.addHead(`hair ${piece}`, f, HAIR_BOX, more.cell ?? 0.036, color, only('head'), { piece, keep: more.keep ?? 0.2 });
}
