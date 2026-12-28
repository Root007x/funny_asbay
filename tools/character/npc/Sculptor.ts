import type { Part, Weights } from '../body.ts';
import { DOWN_ARM, handOf, OPEN, type Arm } from '../limbs.ts';
import { mesh, type Mesh } from '../mesher.ts';
import { along, both, chain, flip, smoothstep, union, type Sdf, type Vec } from '../sdf.ts';
import type { JointName, Skeleton } from '../skeleton.ts';

/** How somebody is built. All heights are joints; the soles are at 0. */
export interface Build {
  hips: number;
  /** How far the legs stand out from the middle. */
  hipX: number;
  chest: number;
  shoulder: readonly [x: number, y: number];
  upperArm: number;
  foreArm: number;
  neck: number;
  head: number;
  /** Heads are all modelled at the size and place of the player's, and then moved and scaled. */
  headSize: number;
  hand: number;
  foot: number;
}

/** Where the moving parts of the face are, on a head at the player's place. */
export interface FaceJoints {
  eyeL: Vec;
  eyeR: Vec;
  /** How far the pupils lie ahead of the eyes. */
  pupil: number;
  browL: Vec;
  browR: Vec;
  mouth: Vec;
  tails: Vec;
}

/** The height of the head's joint in the space heads are modelled in. */
export const HEAD_BASE = 1.34;
const ANKLE = 0.1;

export const only =
  (joint: JointName): Part['weights'] =>
  () => ({ [joint]: 1 });
/** One joint taking over from another; k is the share of the second. */
export const blend = (a: JointName, b: JointName, k: number): Weights => ({ [a]: 1 - k, [b]: k });
export const sideOf = (x: number) => (x > 0 ? 'L' : 'R');
export const box = (x: [number, number], y: [number, number], z: [number, number]): [Vec, Vec] => [
  [x[0], y[0], z[0]],
  [x[1], y[1], z[1]],
];
export const mirrorBox = ([a, b]: [Vec, Vec]): [Vec, Vec] => [
  [-b[0], a[1], a[2]],
  [-a[0], b[1], b[2]],
];

export type More = Partial<Omit<Part, 'name' | 'mesh' | 'weights'>> & { colors?: (m: Mesh) => void; keep?: number };

/** Collects the parts of one figure, and knows its joints and how clothes and skin follow them. */
export class Sculptor {
  readonly parts: Part[] = [];
  readonly shades: Sdf[] = [];
  readonly skeleton: Skeleton;
  readonly build: Build;
  readonly shoulder: Vec;
  readonly elbow: Vec;
  readonly wrist: Vec;
  readonly thigh: Vec;
  readonly knee: Vec;
  readonly ankle: Vec;

  constructor(b: Build, face: FaceJoints) {
    this.build = b;
    this.shoulder = [b.shoulder[0], b.shoulder[1], 0];
    this.elbow = along(this.shoulder, [DOWN_ARM, b.upperArm]);
    this.wrist = along(this.elbow, [DOWN_ARM, b.foreArm]);
    this.thigh = [b.hipX, b.hips - 0.04, 0];
    this.ankle = [b.hipX, ANKLE, 0];
    this.knee = [b.hipX, (this.thigh[1] + ANKLE) / 2, 0];
    const right = ([x, y, z]: Vec): Vec => [-x, y, z];
    const h = (v: Vec) => this.fromHead(v);
    const ahead = ([x, y, z]: Vec): Vec => [x, y, z + face.pupil];
    const fingers = along(this.wrist, [DOWN_ARM, 0.113 * b.hand]);
    const tips = along(this.wrist, [DOWN_ARM, 0.166 * b.hand]);
    this.skeleton = {
      root: { parent: null, at: [0, 0, 0] },
      hips: { parent: 'root', at: [0, b.hips, 0] },
      spine: { parent: 'hips', at: [0, b.hips + (b.chest - b.hips) * 0.47, 0] },
      chest: { parent: 'spine', at: [0, b.chest, 0] },
      neck: { parent: 'chest', at: [0, b.neck, 0] },
      head: { parent: 'neck', at: [0, b.head, 0] },
      eyeL: { parent: 'head', at: h(face.eyeL) },
      eyeR: { parent: 'head', at: h(face.eyeR) },
      pupilL: { parent: 'eyeL', at: h(ahead(face.eyeL)) },
      pupilR: { parent: 'eyeR', at: h(ahead(face.eyeR)) },
      browL: { parent: 'head', at: h(face.browL) },
      browR: { parent: 'head', at: h(face.browR) },
      mouth: { parent: 'head', at: h(face.mouth) },
      tails: { parent: 'head', at: h(face.tails) },
      upperArmL: { parent: 'chest', at: this.shoulder },
      foreArmL: { parent: 'upperArmL', at: this.elbow },
      handL: { parent: 'foreArmL', at: this.wrist },
      fingersL: { parent: 'handL', at: fingers },
      fingertipsL: { parent: 'fingersL', at: tips },
      upperArmR: { parent: 'chest', at: right(this.shoulder) },
      foreArmR: { parent: 'upperArmR', at: right(this.elbow) },
      handR: { parent: 'foreArmR', at: right(this.wrist) },
      fingersR: { parent: 'handR', at: right(fingers) },
      fingertipsR: { parent: 'fingersR', at: right(tips) },
      thighL: { parent: 'hips', at: this.thigh },
      shinL: { parent: 'thighL', at: this.knee },
      footL: { parent: 'shinL', at: this.ankle },
      thighR: { parent: 'hips', at: right(this.thigh) },
      shinR: { parent: 'thighR', at: right(this.knee) },
      footR: { parent: 'shinR', at: right(this.ankle) },
    };
  }

  /** From where heads are modelled to where this one sits, and back. */
  fromHead([x, y, z]: Vec): Vec {
    const { head, headSize: s } = this.build;
    return [x * s, (y - HEAD_BASE) * s + head, z * s];
  }
  toHead([x, y, z]: Vec): Vec {
    const { head, headSize: s } = this.build;
    return [x / s, (y - head) / s + HEAD_BASE, z / s];
  }

  /** cell: the size of the mesh before it is simplified to the share `keep`. */
  add(
    name: string,
    f: Sdf,
    [min, max]: [Vec, Vec],
    cell: number,
    color: string,
    weights: Part['weights'],
    more: More = {},
  ): void {
    const { colors, keep = 0.2, ...rest } = more;
    const m = mesh(f, min, max, cell, color, keep);
    if (!m.triangles.length) throw new Error(`"${name}" is empty.`);
    colors?.(m);
    this.parts.push({ name, mesh: m, weights, ink: true, ...rest });
  }

  /** The same for something modelled on the head: every function here gets places on that head. */
  addHead(
    name: string,
    f: Sdf,
    bounds: [Vec, Vec],
    cell: number,
    color: string,
    weights: Part['weights'],
    more: More = {},
  ): void {
    const { tint, outline } = more;
    this.add(name, f, bounds, cell, color, (x, y, z) => weights(...this.toHead([x, y, z])), {
      ...more,
      ...(tint && { tint: (x, y, z) => tint(...this.toHead([x, y, z])) }),
      ...(outline && { outline: (x, y, z) => outline(...this.toHead([x, y, z])) }),
    });
    const { mesh: m } = this.parts[this.parts.length - 1];
    m.points = m.points.map((p) => this.fromHead(p));
  }

  /** Lets shapes darken the folds round them. */
  shade(...shapes: Sdf[]): void {
    this.shades.push(...shapes);
  }
  shadeHead(...shapes: Sdf[]): void {
    const { headSize } = this.build;
    this.shades.push(
      ...shapes.map(
        (f): Sdf =>
          (x, y, z) =>
            f(...this.toHead([x, y, z])) * headSize,
      ),
    );
  }
  /** Optional things throw no shade: whoever goes without them would keep it. */
  get solids(): Sdf {
    return (x, y, z) => {
      let d = Infinity;
      for (const f of this.shades) d = Math.min(d, f(x, y, z));
      return d;
    };
  }

  // ---- What follows which joint

  /** How far along the left arm, and how far above it. */
  alongArm = (x: number, y: number) => (Math.abs(x) - this.shoulder[0] - y + this.shoulder[1]) * Math.SQRT1_2;
  overArm = (x: number, y: number) => (Math.abs(x) - this.shoulder[0] + y - this.shoulder[1]) * Math.SQRT1_2;

  trunk = (y: number): Weights => {
    const spine = this.skeleton.spine!.at[1];
    const { chest } = this.build;
    if (y < spine + 0.09) return blend('hips', 'spine', smoothstep(spine - 0.08, spine + 0.09, y));
    return blend('spine', 'chest', smoothstep(Math.max(chest - 0.09, spine + 0.09), chest + 0.08, y));
  };

  /** Shirts, jackets and the bare upper body: the trunk, and the sleeves with the arms. */
  shirt = (x: number, y: number): Weights => {
    const at = Math.abs(x);
    const [sx, sy] = this.shoulder;
    const s = this.alongArm(x, y);
    // Only the sleeve follows the arm, not the side of the shirt below it.
    const k =
      smoothstep(-0.09, 0.09, s) *
      smoothstep(sx - 0.11, sx + 0.02, at + Math.max(0, y - sy + 0.03) * 0.3) *
      smoothstep(-0.2, -0.115, this.overArm(x, y));
    const w: Weights = {};
    for (const [joint, v] of Object.entries(this.trunk(y))) w[joint as JointName] = v * (1 - k);
    const { upperArm } = this.build;
    const bend = smoothstep(upperArm - 0.065, upperArm + 0.065, s);
    w[`upperArm${sideOf(x)}`] = k * (1 - bend);
    w[`foreArm${sideOf(x)}`] = k * bend;
    return w;
  };

  arm = (x: number, y: number, z: number): Weights => {
    const side = sideOf(x);
    const { upperArm, foreArm, hand } = this.build;
    const s = this.alongArm(x, y);
    if (s < upperArm / 2) return blend('chest', `upperArm${side}`, smoothstep(-0.07, 0.07, s));
    const wrist = upperArm + foreArm;
    if (s < upperArm + foreArm / 2)
      return blend(`upperArm${side}`, `foreArm${side}`, smoothstep(upperArm - 0.065, upperArm + 0.065, s));
    const h = (s - wrist) / hand;
    const onThumb = z / hand > 0.088 && h < 0.14;
    if (h < 0.07 || onThumb) return blend(`foreArm${side}`, `hand${side}`, smoothstep(-0.03, 0.03, h));
    if (h < 0.14) return blend(`hand${side}`, `fingers${side}`, smoothstep(0.09, 0.13, h));
    return blend(`fingers${side}`, `fingertips${side}`, smoothstep(0.16, 0.2, h));
  };

  leg = (x: number, y: number): Weights => {
    const side = sideOf(x);
    if (y > (this.thigh[1] + this.knee[1]) / 2)
      return blend(`thigh${side}`, 'hips', smoothstep(this.thigh[1] - 0.02, this.thigh[1] + 0.08, y) * 0.6);
    if (y > (this.knee[1] + ANKLE) / 2)
      return blend(`shin${side}`, `thigh${side}`, smoothstep(this.knee[1] - 0.06, this.knee[1] + 0.06, y));
    return blend(`foot${side}`, `shin${side}`, smoothstep(0.085, 0.15, y));
  };

  /** Trousers and shorts: one piece round both legs. */
  trousers = (x: number, y: number): Weights => {
    const hip = this.thigh[1];
    const legs = smoothstep(hip + 0.1, hip - 0.06, y);
    const shin = smoothstep(this.knee[1] + 0.065, this.knee[1] - 0.065, y);
    const left = smoothstep(-0.035, 0.035, x);
    const w: Weights = { hips: 1 - legs };
    for (const [side, k] of [
      ['L', left],
      ['R', 1 - left],
    ] as const) {
      w[`thigh${side}`] = legs * k * (1 - shin);
      w[`shin${side}`] = legs * k * shin;
    }
    return w;
  };

  /** Cloth that hangs from the waist round both legs, and is pushed along by them. */
  skirt =
    (from: number, width = 0.13): Part['weights'] =>
    (x, y) => {
      const cloth = smoothstep(from, from - 0.22, y) * 0.86;
      const left = smoothstep(-width, width, x);
      return { hips: 1 - cloth, thighL: cloth * left, thighR: cloth * (1 - left) };
    };

  // ---- Limbs

  /** Both arms with open hands, from a place on the arm down; the rest is hidden in a sleeve. */
  arms(color: string, radii: Arm['radii'], from = -1): void {
    const { shoulder, elbow, wrist } = this;
    const { hand } = this.build;
    const whole = handOf({ shoulder, elbow, wrist, radii, hand }, OPEN);
    const shape = from < 0 ? whole : both(0.01, whole, (x, y) => from - this.alongArm(x, y));
    this.shade((x, y, z) => whole(Math.abs(x), y, z));
    const start = along(shoulder, [DOWN_ARM, Math.max(from - 0.03, -0.08)]);
    const end = along(wrist, [DOWN_ARM, 0.27 * hand]);
    const place = box(
      [start[0] - 0.1, end[0] + 0.08],
      [end[1] - 0.12, start[1] + 0.1],
      [-0.11 * hand - 0.02, 0.15 * hand + 0.02],
    );
    const hands = this.build.upperArm + this.build.foreArm;
    const outline = (x: number, y: number) => 1 - 0.58 * smoothstep(hands - 0.1, hands + 0.04, this.alongArm(x, y));
    this.add('armL', shape, place, 0.0125 * hand, color, this.arm, { keep: 0.13, outline });
    this.add('armR', flip(shape), mirrorBox(place), 0.0125 * hand, color, this.arm, { keep: 0.13, outline });
  }

  /** The bare leg without its foot, to be cut where clothes hide it. radii: thigh, knee, calf, ankle. */
  legShape([thigh, knee, calf, end]: readonly [number, number, number, number]): Sdf {
    const long = this.knee[1] - ANKLE;
    return union(
      0.03,
      chain([this.thigh, this.knee], [thigh, knee]),
      chain(
        [
          this.knee,
          along(this.knee, [[0, -1, 0], long * 0.32], [[0, 0, -1], 0.016]),
          along(this.ankle, [[0, 1, 0], 0.02]),
        ],
        [knee, calf, end],
        0.03,
      ),
    );
  }

  /** The same thing for both feet or legs. */
  twice(
    name: string,
    f: Sdf,
    place: [Vec, Vec],
    cell: number,
    color: string | ((side: 'L' | 'R') => string),
    weights: Part['weights'],
    more?: More,
  ): void {
    const of = (side: 'L' | 'R') => (typeof color === 'string' ? color : color(side));
    this.add(`${name}L`, f, place, cell, of('L'), weights, more);
    this.add(`${name}R`, flip(f), mirrorBox(place), cell, of('R'), weights, more);
  }

  foot = (x: number, y: number): Weights => blend(`foot${sideOf(x)}`, `shin${sideOf(x)}`, smoothstep(0.12, 0.2, y));
}
