/** How each of them stands, walks, runs, panics, looks back, takes fright and hides. */
import { curve, footAt, wave, type Clip, type Gait } from '../animations.ts';
import type { Pose } from '../rig.ts';
import { clamp, lerp, smoothstep } from '../sdf.ts';
import type { Sculptor } from './Sculptor.ts';

/** Every clip that a street character has to bring. The game asks for them by these names. */
export const MOTIONS = ['idle', 'walk', 'run', 'panic', 'lookBack', 'reaction', 'hide'] as const;

/** x: back (ahead is negative), out: away from the body, bend: the elbow, twist: the elbow turned inward. */
type Arm = readonly [x: number, out: number, bend: number, twist?: number];
/** Where the ball of a foot is, its pitch and its turn. x is outward. */
type Foot = readonly [x: number, y: number, z: number, pitch?: number, yaw?: number];
/** A pose in plain numbers, so that any two can be mixed. */
interface Stance {
  hips: readonly [number, number, number];
  pelvis: readonly [number, number, number];
  trunk: readonly [number, number, number];
  head: readonly [number, number, number];
  left: Arm;
  right: Arm;
  wrists: readonly [number, number];
  curl: readonly [number];
  spin: readonly [number];
  footL: Foot;
  footR: Foot;
}
type Part = Partial<Stance>;
const FIELDS = [
  'hips',
  'pelvis',
  'trunk',
  'head',
  'left',
  'right',
  'wrists',
  'curl',
  'spin',
  'footL',
  'footR',
] as const;

function mix(a: Stance, b: Stance, k: number): Stance {
  const between = (field: (typeof FIELDS)[number]) => {
    const [p, q] = [a[field] as readonly number[], b[field] as readonly number[]];
    return Array.from({ length: Math.max(p.length, q.length) }, (_, i) => lerp(p[i] ?? 0, q[i] ?? 0, k));
  };
  return Object.fromEntries(FIELDS.map((f) => [f, between(f)])) as unknown as Stance;
}

/** Goes from pose to pose, resting a little in each. What a pose leaves out is as in `rest`. */
function sequence(rest: Stance, ...keys: [at: number, pose: Part][]): (t: number) => Stance {
  const poses = keys.map(([at, pose]) => ({ at, pose: { ...rest, ...pose } }));
  return (t) => {
    const next = poses.findIndex((p) => p.at > t);
    if (next < 0) return poses[poses.length - 1].pose;
    if (next === 0) return poses[0].pose;
    const [a, b] = [poses[next - 1], poses[next]];
    return mix(a.pose, b.pose, smoothstep(a.at, b.at, t));
  };
}

const poseOf = (s: Stance): Pose => ({
  ...{ spin: s.spin[0], hips: s.hips, pelvis: s.pelvis, trunk: s.trunk, head: s.head, tails: 0 },
  armL: { x: s.left[0], z: s.left[1], bend: s.left[2], twist: s.left[3] ?? 0 },
  armR: { x: s.right[0], z: -s.right[1], bend: s.right[2], twist: s.right[3] ?? 0 },
  ...{ wrists: s.wrists, curl: s.curl[0] },
  feet: {
    L: { ball: [s.footL[0], s.footL[1], s.footL[2]], pitch: s.footL[3] ?? 0, yaw: s.footL[4] ?? 0 },
    R: { ball: [-s.footR[0], s.footR[1], s.footR[2]], pitch: s.footR[3] ?? 0, yaw: -(s.footR[4] ?? 0) },
  },
});

/** What makes one person's steps theirs. */
interface Manner {
  /** Units a second for which each gait is drawn. */
  walk: number;
  run: number;
  /** Seconds a stride of the run takes. */
  beat: number;
  /** The length of the steps, 1 for as long as the legs allow. */
  stride?: number;
  /** Ahead, for walking and running. */
  lean: readonly [number, number];
  /** From side to side, like a duck. */
  sway?: number;
  bounce?: number;
  /** How far the arms swing, stand off the body and bend, walking and running. */
  arms: { swing: readonly [number, number]; out: number; bend: readonly [number, number] };
  /** The head against the lean: less than 1 hangs, more looks up. */
  chin?: number;
  /** The heels come up behind. */
  kick?: number;
  /** How far the foot rolls over its toes. Pointed shoes would dig into the ground. */
  roll?: number;
  /** A run with arms like this instead. */
  runArms?: (t: number) => { left: Arm; right: Arm };
  panic: (t: number, run: Stance) => Part;
}

interface Person extends Manner {
  rest: (standing: Stance) => Stance;
  idle: { seconds: number; pose: (rest: Stance) => (t: number) => Stance };
  reaction: { seconds: number; pose: (rest: Stance, leg: number) => (t: number) => Stance };
  hide: (rest: Stance, leg: number) => (t: number) => Stance;
}

/** Shakes fast: n times over the clip. */
const shiver = (t: number, n: number) => wave(t * n);

/** Down behind something, small, with the head between the hands. */
const crouch =
  (deep: number, more: Part = {}) =>
  (rest: Stance, leg: number): Stance => ({
    ...rest,
    hips: [0, -deep * leg, -0.1 * leg],
    pelvis: [0.25, 0, 0],
    trunk: [0.75, 0, 0],
    head: [-0.35, 0, 0],
    left: [-1.9, 0.35, 2.1, 0.35],
    right: [-1.9, 0.35, 2.1, 0.35],
    curl: [0.35],
    footL: [rest.footL[0] + 0.05, 0, 0.16, 0.12, 0.35],
    footR: [rest.footR[0] + 0.05, 0, 0.02, 0.5, 0.35],
    ...more,
  });

const PERSONS: Record<string, Person> = {
  nervous: {
    ...{ walk: 1.7, run: 6.1, beat: 0.4, lean: [0.14, 0.24], chin: 0.6, kick: 0.9 },
    arms: { swing: [0.18, 0.55], out: 0.12, bend: [1.5, 1.7] },
    panic: (t) => ({
      left: [-2.5 + 0.35 * shiver(t, 3), 0.55 + 0.25 * wave(t * 2), 0.5 + 0.3 * wave(t * 3, 0.2)],
      right: [-2.5 + 0.35 * wave(t * 3, 0.5), 0.55 + 0.25 * wave(t * 2, 0.4), 0.5 + 0.3 * wave(t * 3, 0.7)],
      head: [-0.35, 0.35 * wave(t * 2), 0.12 * shiver(t, 4)],
    }),
    rest: (s) => ({
      ...s,
      ...{ trunk: [0.2, 0, 0], head: [-0.08, 0, 0], hips: [0, -0.035, 0], curl: [0.75] },
      ...{
        left: [-0.42, 0.12, 1.75, 0.62],
        right: [-0.42, 0.12, 1.75, 0.62],
        footL: [s.footL[0] - 0.02, 0, 0.12, 0, -0.12],
        footR: [s.footR[0] - 0.02, 0, 0.12, 0, -0.12],
      },
    }),
    idle: {
      seconds: 4,
      pose: (rest) => (t) => {
        // Looks over one shoulder, over the other, and at once again.
        const look = curve(0, 0.85, 0.9, 0.1, -0.85, -0.95, -0.5, 0.6, 0)(t);
        const wring = wave(t * 8);
        return {
          ...rest,
          hips: [0.008 * wave(t * 2), rest.hips[1] + 0.004 * shiver(t, 24), 0],
          trunk: [0.2 + 0.02 * wave(t * 4), look * 0.2, 0],
          head: [-0.08 + 0.05 * Math.abs(look), look * 0.75, 0.06 * wave(t * 3)],
          left: [-0.42 + 0.06 * wring, 0.12, 1.75 + 0.05 * wring, 0.62],
          right: [-0.42 - 0.06 * wring, 0.12, 1.75 - 0.05 * wring, 0.62],
          footL: [rest.footL[0], 0, 0.12, 0.05 + 0.05 * shiver(t, 16), -0.12],
        };
      },
    },
    reaction: {
      seconds: 1.4,
      pose: (rest, leg) => {
        const up: Part = {
          trunk: [-0.2, 0, 0],
          head: [-0.3, 0, 0],
          left: [-2.7, 0.6, 0.35],
          right: [-2.7, 0.6, 0.35],
          curl: [0],
        };
        const run = sequence(
          rest,
          [0, { hips: [0, -0.16 * leg, 0], trunk: [0.4, 0, 0] }],
          [0.2, { ...up, hips: [0, 0.3, 0], footL: [0.2, 0.3, 0.12, 0.5, 0.5], footR: [0.2, 0.26, 0.02, 0.7, 0.5] }],
          [0.36, { ...up, hips: [0, -0.1 * leg, 0], footL: [0.15, 0, 0.12, 0, -0.2], footR: [0.15, 0, 0.12, 0, -0.2] }],
          [
            0.55,
            {
              hips: [0, -0.12 * leg, -0.02],
              left: [-1.5, 0.15, 2.3, 0.3],
              right: [-1.5, 0.15, 2.3, 0.3],
              head: [0.1, 0, 0],
              curl: [0.2],
            },
          ],
          [
            0.85,
            {
              hips: [0, -0.12 * leg, -0.02],
              left: [-1.5, 0.15, 2.3, 0.3],
              right: [-1.5, 0.15, 2.3, 0.3],
              head: [0.05, 0.3, 0],
              curl: [0.2],
            },
          ],
          [1, {}],
        );
        return (t) => {
          const s = run(t);
          const k = smoothstep(0.36, 0.5, t) * (1 - smoothstep(0.85, 1, t));
          return {
            ...s,
            hips: [0.016 * k * shiver(t, 14), s.hips[1], s.hips[2]],
            head: [s.head[0], s.head[1] + 0.08 * k * shiver(t, 17), s.head[2]],
          };
        };
      },
    },
    hide: (rest, leg) => (t) => {
      const s = crouch(0.42)(rest, leg);
      // One look, and down again.
      const peep = smoothstep(0.55, 0.65, t) * (1 - smoothstep(0.8, 0.86, t));
      return {
        ...s,
        hips: [0.007 * shiver(t, 30), lerp(-0.42, -0.34, peep) * leg, -0.1 * leg],
        trunk: [lerp(0.75, 0.5, peep), 0, 0],
        head: [lerp(0.25, -0.45, peep), 0.35 * wave(t * 2.0) * peep, 0.03 * shiver(t, 26)],
      };
    },
  },

  overconfident: {
    ...{
      walk: 2.0,
      run: 5.8,
      beat: 0.46,
      lean: [-0.1, 0.02],
      chin: 0.4,
      sway: 0.09,
      bounce: 0.8,
      kick: 0.7,
      roll: 0.45,
    },
    arms: { swing: [0.6, 0.8], out: 0.32, bend: [0.45, 1.35] },
    panic: (t) => ({
      // Tries to hold on to his hair.
      left: [-2.15 + 0.08 * wave(t * 2), 0.5, 2.2, 0.1],
      right: [-1.9 + 0.9 * wave(t * 2), 0.85, 0.5 + 0.3 * wave(t * 2, 0.3)],
      ...{ trunk: [-0.14, 0.25 * wave(t), 0.08 * wave(t * 2)], head: [-0.2, -0.2 * wave(t), 0], curl: [0.15] },
    }),
    rest: (s) => ({
      ...s,
      ...{ trunk: [-0.12, 0, 0], head: [-0.06, 0, 0], hips: [0.02, -0.03, 0], curl: [0.7] },
      ...{
        left: [0.35, 0.85, 1.72, 1.1],
        right: [0.35, 0.85, 1.72, 1.1],
        footL: [s.footL[0] + 0.05, 0, 0.14, 0, 0.45],
        footR: [s.footR[0] + 0.03, 0, 0.1, 0, 0.4],
      },
    }),
    idle: {
      seconds: 4.5,
      pose: (rest) => {
        // Hands on the hips; then two fingers along the hair.
        const comb: Part = {
          right: [-2.25, 0.35, 2.05, 0.15],
          head: [-0.12, -0.25, 0.1],
          curl: [0.35],
          trunk: [-0.16, 0.12, 0.03],
        };
        const run = sequence(
          rest,
          [0, {}],
          [0.42, { head: [-0.12, 0.3, -0.05], trunk: [-0.14, 0.1, 0] }],
          [0.58, comb],
          [0.74, { ...comb, right: [-2.55, 0.5, 1.8, 0.1], head: [-0.2, -0.3, 0.12] }],
          [0.92, {}],
          [1, {}],
        );
        return (t) => {
          const s = run(t);
          const breath = wave(t * 2);
          return {
            ...s,
            hips: [0.02 + 0.012 * wave(t), -0.03, 0],
            trunk: [s.trunk[0] - 0.02 * breath, s.trunk[1], s.trunk[2]],
            footL: [s.footL[0], 0, 0.14, 0.16 * Math.max(0, wave(t * 6)) * (t < 0.45 ? 1 : 0), 0.45],
          };
        };
      },
    },
    reaction: {
      seconds: 1.7,
      pose: (rest, leg) => {
        const run = sequence(
          rest,
          [0, {}],
          // Too late, he looks again.
          [0.14, { head: [0, 0.8, 0], trunk: [-0.05, 0.3, 0] }],
          [0.24, { head: [-0.1, 0, 0] }],
          [
            0.4,
            {
              trunk: [-0.62, 0, 0],
              head: [0.4, 0, 0],
              hips: [0, -0.12 * leg, 0.08],
              left: [-1.6, 1.2, 0.2],
              right: [-1.6, 1.2, 0.2],
              curl: [0],
              footR: [0.16, 0.16, 0.4, -0.3, 0.2],
              footL: [0.12, 0, -0.02, 0, 0.3],
            },
          ],
          [
            0.52,
            {
              trunk: [-0.5, 0.2, 0.2],
              head: [0.3, 0, 0],
              hips: [0.03, -0.1 * leg, 0.02],
              left: [-0.4, 1.4, 0.2],
              right: [-2.6, 1.2, 0.2],
              curl: [0],
              footR: [0.16, 0.1, 0.3, -0.2, 0.2],
            },
          ],
          [
            0.66,
            {
              trunk: [0.1, 0, 0],
              hips: [0, -0.05, 0],
              left: [-0.9, 0.3, 1.7, 0.4],
              right: [-0.9, 0.3, 1.7, 0.4],
              head: [0.05, 0, 0],
            },
          ],
          [
            0.8,
            {
              left: [-0.7, 0.3, 1.9, 0.5],
              right: [-0.7, 0.3, 1.9, 0.5],
              trunk: [-0.16, 0, 0],
              head: [-0.12, -0.2, 0.1],
            },
          ],
          [1, {}],
        );
        return run;
      },
    },
    hide: (rest, leg) => (t) => {
      // Squats with a hand before the face, as if nobody could know who that is.
      const s = crouch(0.38, {
        trunk: [0.35, 0.15, 0],
        head: [-0.05, -0.2, 0],
        left: [-1.35, 0.35, 2.0, 0.55],
        right: [0.1, 0.75, 1.6, 1.0],
      })(rest, leg);
      const peep = smoothstep(0.4, 0.5, t) * (1 - smoothstep(0.75, 0.85, t));
      return {
        ...s,
        head: [-0.05 - 0.1 * peep, -0.2 + 0.65 * peep, 0.08 * peep],
        left: [-1.35 + 0.3 * peep, 0.35 + 0.15 * peep, 2.0, 0.55],
      };
    },
  },

  lazy: {
    ...{
      walk: 1.1,
      run: 4.9,
      beat: 0.5,
      stride: 0.82,
      lean: [-0.06, 0.06],
      chin: -1.4,
      sway: 0.16,
      bounce: 0.6,
      kick: 0.45,
    },
    arms: { swing: [0.22, 0.5], out: 0.6, bend: [0.25, 0.9] },
    panic: (t) => ({
      // Holds his lungi up with one hand.
      left: [-0.25, 0.45, 1.35, 0.95],
      right: [-2.3 + 0.5 * wave(t * 2), 0.75 + 0.3 * wave(t * 2, 0.25), 0.4],
      ...{ trunk: [-0.12, 0.2 * wave(t), 0.12 * wave(t)], head: [-0.25, 0.2 * wave(t, 0.3), 0], curl: [0.4] },
    }),
    rest: (s) => ({
      ...s,
      ...{ trunk: [-0.1, 0, 0], head: [0.22, 0, 0.06], hips: [0, -0.03, 0.02], curl: [0.4] },
      ...{
        left: [0.12, 0.42, 0.25],
        right: [-0.12, 0.5, 1.15, 0.75],
        footL: [s.footL[0] + 0.02, 0, 0.12, 0, 0.5],
        footR: [s.footR[0] + 0.02, 0, 0.12, 0, 0.5],
      },
    }),
    idle: {
      seconds: 5.5,
      pose: (rest) => {
        const yawn: Part = {
          head: [-0.42, 0, -0.05],
          trunk: [-0.24, 0, 0],
          left: [-1.75, 0.4, 2.05, 0.45],
          hips: [0, -0.02, 0.05],
        };
        const run = sequence(
          rest,
          [0, {}],
          [0.45, {}],
          [0.6, yawn],
          [0.78, { ...yawn, head: [-0.5, 0.06, -0.05] }],
          [0.94, {}],
          [1, {}],
        );
        return (t) => {
          const s = run(t);
          const breath = wave(t * 2);
          // Scratches his belly the while.
          const scratch = wave(t * 9) * (t < 0.5 ? 1 : 0.3);
          return {
            ...s,
            hips: [0.012 * wave(t), s.hips[1], s.hips[2]],
            trunk: [s.trunk[0] - 0.025 * breath, 0.04 * wave(t), 0],
            head: [s.head[0] + 0.05 * wave(t * 1, 0.2) * (t < 0.45 ? 1 : 0.2), s.head[1], s.head[2]],
            right: [s.right[0], s.right[1], 1.15 + 0.13 * scratch, 0.75],
          };
        };
      },
    },
    reaction: {
      seconds: 1.8,
      pose: (rest, leg) => {
        const cheeks: Part = { left: [-1.75, 0.5, 2.15, 0.35], right: [-1.75, 0.5, 2.15, 0.35], curl: [0.1] };
        const run = sequence(
          rest,
          [0, {}],
          // It takes him a while.
          [0.3, { head: [0.1, 0.25, 0.1] }],
          [0.4, { hips: [0, -0.14 * leg, 0], trunk: [0.1, 0, 0] }],
          [
            0.52,
            {
              ...cheeks,
              hips: [0, 0.16, 0],
              trunk: [-0.25, 0, 0],
              head: [-0.3, 0, 0],
              footL: [0.22, 0.15, 0.12, 0.4, 0.6],
              footR: [0.22, 0.15, 0.12, 0.4, 0.6],
            },
          ],
          [0.64, { ...cheeks, hips: [0, -0.16 * leg, 0], trunk: [0.05, 0, 0], head: [-0.1, 0, 0] }],
          [0.72, { ...cheeks, hips: [0, -0.06 * leg, 0], head: [-0.15, 0, 0.1] }],
          [0.86, { ...cheeks, hips: [0, -0.07 * leg, 0], head: [-0.15, 0, -0.1] }],
          [1, {}],
        );
        return run;
      },
    },
    hide: (rest, leg) => (t) => {
      // Sits down on his heels, and nearly falls asleep there.
      const nod = smoothstep(0, 0.6, t) * (1 - smoothstep(0.66, 0.72, t));
      const s = crouch(0.42, { trunk: [0.12, 0, 0], left: [-0.95, 0.55, 1.2, 0.5], right: [-1.35, 0.4, 2.15, 0.45] })(
        rest,
        leg,
      );
      return {
        ...s,
        hips: [0, -0.42 * leg - 0.01 * wave(t * 2), -0.04],
        trunk: [0.12 + 0.14 * nod, 0, 0.05 * nod],
        head: [-0.15 + 0.6 * nod, 0, 0.18 * nod],
        footL: [s.footL[0] + 0.05, 0, 0.16, 0, 0.6],
        footR: [s.footR[0] + 0.05, 0, 0.14, 0, 0.6],
      };
    },
  },

  dramatic: {
    ...{
      stride: 0.93,
      walk: 1.9,
      run: 6.2,
      beat: 0.5,
      lean: [-0.04, 0.14],
      chin: 0.8,
      sway: 0.05,
      bounce: 1.25,
      kick: 0.8,
      roll: 0.45,
    },
    arms: { swing: [0.7, 0.9], out: 0.35, bend: [0.3, 0.6] },
    // Runs as in slow motion, with the arms behind.
    runArms: (t) => ({ left: [0.75 + 0.3 * wave(t), 0.6, 0.15], right: [-0.9 + 0.35 * wave(t, 0.5), 0.65, 0.45] }),
    panic: (t) => ({
      left: [-1.9 + 0.55 * wave(t), 1.15, 0.25 + 0.2 * wave(t, 0.3)],
      right: [-1.9 + 0.55 * wave(t, 0.5), 1.15, 0.25 + 0.2 * wave(t, 0.8)],
      ...{ trunk: [-0.18, 0.35 * wave(t), 0], head: [-0.45, 0.25 * wave(t, 0.4), 0.15 * wave(t * 2)], curl: [0.05] },
    }),
    rest: (s) => ({
      ...s,
      ...{ trunk: [-0.08, 0.1, 0], head: [-0.08, 0, 0.05], hips: [0.02, -0.03, 0], curl: [0.25] },
      ...{
        left: [-0.75, 0.75, 0.55],
        right: [-1.0, 0.2, 1.75, 0.62],
        footL: [s.footL[0] + 0.02, 0, 0.26, 0, 0.25],
        footR: [s.footR[0], 0, 0.02, 0.05, 0.6],
      },
    }),
    idle: {
      seconds: 5.5,
      pose: (rest) => {
        // The back of the hand on the brow, and the arm to the last row.
        const woe: Part = {
          right: [-2.35, 0.55, 0.95, 0.35],
          left: [-1.1, 1.1, 0.25],
          trunk: [-0.26, 0.2, 0.06],
          head: [-0.3, -0.2, 0.18],
          wrists: [0, -0.5],
        };
        const plea: Part = {
          right: [-0.95, 0.25, 1.85, 0.7],
          left: [-1.6, 0.55, 0.2],
          trunk: [0.08, -0.12, 0],
          head: [-0.15, 0.25, -0.08],
        };
        const run = sequence(
          rest,
          [0, {}],
          [0.2, woe],
          [0.44, { ...woe, left: [-1.35, 1.2, 0.2], head: [-0.36, -0.28, 0.22] }],
          [0.64, plea],
          [0.84, { ...plea, left: [-1.75, 0.6, 0.15] }],
          [1, {}],
        );
        return (t) => {
          const s = run(t);
          return {
            ...s,
            hips: [0.02 + 0.015 * wave(t), -0.03, 0],
            trunk: [s.trunk[0] - 0.02 * wave(t * 3), s.trunk[1], s.trunk[2]],
          };
        };
      },
    },
    reaction: {
      seconds: 2.2,
      pose: (rest, leg) => {
        const heart: Part = { right: [-0.95, 0.25, 1.95, 0.75], curl: [0.3] };
        return sequence(
          rest,
          [0, {}],
          [0.12, { ...heart, trunk: [0.2, 0, 0], left: [-0.5, 0.4, 1.2], hips: [0, -0.06 * leg, 0] }],
          [
            0.26,
            {
              ...heart,
              trunk: [-0.45, 0.1, 0],
              head: [-0.35, 0, 0],
              left: [-2.4, 0.9, 0.2],
              hips: [0, -0.06 * leg, -0.05],
              footL: [0.12, 0.05, 0.34, -0.25, 0.2],
            },
          ],
          [
            0.45,
            {
              ...heart,
              trunk: [-0.5, 0.25, 0.1],
              head: [-0.3, -0.2, 0.2],
              left: [-2.6, 1.0, 0.25],
              hips: [0.05, -0.14 * leg, -0.08],
              footL: [0.14, 0, 0.3, 0, 0.3],
              footR: [0.1, 0, -0.14, 0.5, 0.5],
            },
          ],
          // Sinks down, but not so far that nobody could see it.
          [
            0.66,
            {
              right: [-2.35, 0.55, 0.95, 0.35],
              wrists: [0, -0.5],
              trunk: [-0.35, 0.2, 0.15],
              head: [-0.4, -0.3, 0.25],
              left: [-0.3, 1.0, 0.3],
              hips: [0.02, -0.29 * leg, -0.04],
              footL: [0.14, 0, 0.3, 0, 0.3],
              footR: [0.1, 0, -0.16, 0.9, 0.4],
            },
          ],
          [
            0.8,
            {
              right: [-2.35, 0.55, 0.95, 0.35],
              wrists: [0, -0.5],
              trunk: [-0.38, 0.2, 0.18],
              head: [-0.45, -0.3, 0.28],
              left: [-0.2, 1.0, 0.3],
              hips: [0.02, -0.3 * leg, -0.04],
              footL: [0.14, 0, 0.3, 0, 0.3],
              footR: [0.1, 0, -0.16, 0.9, 0.4],
            },
          ],
          [1, {}],
        );
      },
    },
    hide: (rest, leg) => (t) => {
      // On one knee, with the face in the crook of an arm, and still not quite able to keep still.
      const s = crouch(0.4, {
        trunk: [0.45, 0.2, 0],
        head: [0.1, 0.25, 0],
        left: [-1.75, 0.15, 1.75, 0.75],
        right: [-0.6, 0.35, 1.6, 0.8],
        footL: [0.13, 0, 0.26, 0, 0.2],
        footR: [0.12, 0, -0.18, 0.95, 0.2],
      })(rest, leg);
      const peep = smoothstep(0.35, 0.5, t) * (1 - smoothstep(0.7, 0.85, t));
      return {
        ...s,
        head: [0.1 - 0.35 * peep, 0.25 - 0.55 * peep, 0.05 * wave(t)],
        right: [-0.6 - 0.9 * peep, 0.35 + 0.5 * peep, 1.6 - 1.2 * peep, 0.8 - 0.8 * peep],
      };
    },
  },

  confused: {
    ...{ walk: 1.4, run: 5.3, beat: 0.36, lean: [0.03, 0.16], chin: 0.7, sway: 0.13, bounce: 0.9, kick: 1.0 },
    arms: { swing: [0.45, 0.75], out: 0.4, bend: [0.4, 1.0] },
    panic: (t) => ({
      // One arm points here, the other there.
      left: [-1.5, 0.9 + 0.5 * wave(t), 0.15],
      right: [-1.5, 0.9 + 0.5 * wave(t, 0.5), 0.15],
      ...{ trunk: [0.05, 0.45 * wave(t), 0], head: [-0.1, -0.75 * wave(t), 0.15 * wave(t * 2)], curl: [0.05] },
    }),
    rest: (s) => ({
      ...s,
      ...{ trunk: [0.02, 0, 0.05], head: [0, 0.1, 0.22], hips: [0, -0.02, 0], curl: [0.3] },
      ...{
        left: [-0.35, 0.45, 1.15],
        right: [-2.2, 0.62, 1.75, -0.1],
        footL: [s.footL[0], 0, 0.11, 0, -0.25],
        footR: [s.footR[0], 0, 0.11, 0, -0.25],
      },
    }),
    idle: {
      seconds: 4.5,
      pose: (rest) => {
        const other: Part = { head: [-0.05, -0.35, -0.24], trunk: [0, -0.1, -0.05], left: [-0.5, 0.8, 1.3, -0.4] };
        const run = sequence(rest, [0, {}], [0.3, {}], [0.45, other], [0.72, other], [0.9, {}], [1, {}]);
        return (t) => {
          const s = run(t);
          const scratch = wave(t * 12) * (t < 0.36 || t > 0.8 ? 1 : 0.2);
          return {
            ...s,
            hips: [0.012 * wave(t), -0.02 + 0.004 * wave(t * 2), 0],
            right: [-2.2 + 0.05 * scratch, 0.62, 1.75 + 0.14 * scratch, -0.1],
          };
        };
      },
    },
    reaction: {
      seconds: 1.9,
      pose: (rest, leg) => {
        const low: Part = { left: [-0.5, 0.9, 0.7], right: [-0.5, 0.9, 0.7], curl: [0.1] };
        // Which way? This way? Once round, and a shrug.
        return sequence(
          rest,
          [0, {}],
          [0.12, { ...low, head: [0, 0.95, 0], trunk: [0, 0.3, 0] }],
          [0.24, { ...low, head: [0, -0.95, 0], trunk: [0, -0.3, 0] }],
          [0.33, { ...low, hips: [0, -0.16 * leg, 0], trunk: [0.1, -0.5, 0] }],
          [
            0.45,
            {
              ...low,
              spin: [Math.PI],
              hips: [0, 0.14, 0],
              trunk: [0, 0.3, 0],
              left: [-0.4, 1.4, 0.2],
              right: [-0.4, 1.4, 0.2],
              footL: [0.1, 0.14, 0.1, 0.4],
              footR: [0.1, 0.18, -0.02, 0.6],
            },
          ],
          [0.57, { ...low, spin: [Math.PI * 2], hips: [0, -0.16 * leg, 0], trunk: [0.1, 0.2, 0] }],
          [
            0.7,
            {
              spin: [Math.PI * 2],
              left: [-0.45, 0.75, 1.75, -0.75],
              right: [-0.45, 0.75, 1.75, -0.75],
              wrists: [-0.5, -0.5],
              head: [-0.05, 0, 0.3],
              hips: [0, -0.02, 0],
              curl: [0],
            },
          ],
          [
            0.86,
            {
              spin: [Math.PI * 2],
              left: [-0.45, 0.8, 1.8, -0.75],
              right: [-0.45, 0.8, 1.8, -0.75],
              wrists: [-0.5, -0.5],
              head: [-0.05, 0, 0.32],
              hips: [0, -0.02, 0],
              curl: [0],
            },
          ],
          [1, { spin: [Math.PI * 2] }],
        );
      },
    },
    hide: (rest, leg) => (t) => {
      // Hands over the eyes: whom he cannot see cannot see him.
      const s = crouch(0.4, { trunk: [0.3, 0, 0], left: [-1.62, 0.3, 2.0, 0.42], right: [-1.62, 0.3, 2.0, 0.42] })(
        rest,
        leg,
      );
      const peep = smoothstep(0.5, 0.58, t) * (1 - smoothstep(0.8, 0.88, t));
      return {
        ...s,
        head: [-0.05, 0.3 * peep, 0.12 * wave(t)],
        left: [-1.62 + 0.35 * peep, 0.3 + 0.35 * peep, 2.0, 0.42],
      };
    },
  },

  runner: {
    ...{ walk: 2.3, run: 7.6, beat: 0.44, lean: [0.05, 0.3], chin: 0.75, bounce: 1.1, kick: 1.3 },
    arms: { swing: [0.6, 1.15], out: 0.14, bend: [1.1, 1.65] },
    panic: (t, run) => ({
      // Good form, twice as much of it.
      ...{ left: [run.left[0] * 1.5 - 0.3, 0.3, 1.9], right: [run.right[0] * 1.5 - 0.3, 0.3, 1.9] },
      ...{ trunk: [-0.05, run.trunk[1] * 1.6, 0], head: [-0.3, 0.3 * wave(t * 2), 0.1 * wave(t * 3)], curl: [0] },
    }),
    rest: (s) => ({
      ...s,
      ...{ trunk: [0.06, 0, 0], head: [-0.04, 0, 0], hips: [0, -0.05, 0], curl: [0.8] },
      ...{
        left: [0.15, 0.22, 1.7],
        right: [-0.25, 0.22, 1.7],
        footL: [s.footL[0], 0, 0.12, 0, 0.1],
        footR: [s.footR[0], 0, 0.12, 0, 0.1],
      },
    }),
    idle: {
      seconds: 3.6,
      pose: (rest) => (t) => {
        // From one foot to the other, and now and then a stretch.
        const stretch = smoothstep(0.55, 0.66, t) * (1 - smoothstep(0.86, 0.97, t));
        const hop = 1 - stretch;
        const beat = t * 9;
        const up = Math.max(0, wave(beat));
        const other = Math.max(0, -wave(beat));
        const s = {
          ...rest,
          hips: [0.02 * wave(beat) * hop, -0.05 + 0.03 * Math.abs(wave(beat)) * hop, 0] as const,
          trunk: [0.06, 0.12 * wave(beat) * hop, 0.03 * wave(beat) * hop] as const,
          head: [-0.04, 0.45 * wave(t) * hop, 0] as const,
          left: [0.4 * wave(beat), 0.22, 1.7] as const,
          right: [-0.4 * wave(beat), 0.22, 1.7] as const,
          footL: [rest.footL[0], 0.09 * up * hop, 0.12, 0.45 * up * hop, 0.1] as const,
          footR: [rest.footR[0], 0.09 * other * hop, 0.12, 0.45 * other * hop, 0.1] as const,
        };
        const reach: Stance = {
          ...rest,
          ...{
            hips: [0.05, -0.05, 0],
            trunk: [0, 0, -0.42],
            head: [0, 0, -0.15],
            left: [-3.0, 0.1, 0.35],
            right: [0.3, 0.75, 1.6, 1.0],
            curl: [0.2],
          },
          ...{ footL: [rest.footL[0] + 0.1, 0, 0.12, 0, 0.2], footR: [rest.footR[0] + 0.1, 0, 0.12, 0, 0.2] },
        };
        return mix(s, reach, stretch);
      },
    },
    reaction: {
      seconds: 1.4,
      pose: (rest, leg) => {
        // A star in the air, and at once in the starting blocks.
        const blocks: Part = {
          hips: [0, -0.3 * leg, 0.1],
          trunk: [0.85, 0, 0],
          head: [-0.75, 0, 0],
          left: [-0.65, 0.2, 0.15],
          right: [0.9, 0.2, 1.3],
          footL: [0.1, 0, 0.3, 0.1, 0],
          footR: [0.1, 0, -0.22, 0.9, 0],
          curl: [0.2],
        };
        return sequence(
          rest,
          [0, { hips: [0, -0.18 * leg, 0], trunk: [0.3, 0, 0], left: [0.6, 0.4, 0.6], right: [0.6, 0.4, 0.6] }],
          [
            0.2,
            {
              hips: [0, 0.34, 0],
              trunk: [-0.12, 0, 0],
              head: [-0.2, 0, 0],
              left: [-2.9, 0.75, 0.1],
              right: [-2.9, 0.75, 0.1],
              curl: [0],
              footL: [0.42, 0.36, 0.05, 0.4, 0.3],
              footR: [0.42, 0.36, 0.05, 0.4, 0.3],
            },
          ],
          [0.4, { hips: [0, -0.2 * leg, 0], trunk: [0.4, 0, 0], left: [0.2, 0.5, 0.6], right: [0.2, 0.5, 0.6] }],
          [0.58, blocks],
          [0.8, { ...blocks, hips: [0, -0.3 * leg, 0.14], head: [-0.85, 0, 0] }],
          [1, {}],
        );
      },
    },
    hide: (rest, leg) => (t) => {
      // Ready to be off at any moment.
      const s = crouch(0.36, {
        trunk: [0.6, 0, 0],
        head: [-0.4, 0, 0],
        left: [-0.75, 0.2, 0.5],
        right: [-0.2, 0.25, 1.9],
        footL: [0.12, 0, 0.26, 0.05, 0.05],
        footR: [0.12, 0, -0.16, 0.85, 0.05],
      })(rest, leg);
      const look = curve(0, 0.8, 0.8, 0, -0.8, -0.8, 0)(t);
      return {
        ...s,
        hips: [0, (-0.36 + 0.02 * wave(t * 4)) * leg, -0.05],
        head: [-0.4, look, 0],
        trunk: [0.6, look * 0.25, 0],
      };
    },
  },
};

export function motionsOf(id: string, s: Sculptor): Clip[] {
  const p = PERSONS[id];
  // Everything about steps is for the length of the player's legs, and scaled from there.
  const leg = (s.thigh[1] - s.ankle[1]) / 0.52;
  const x = s.ankle[0];
  const { stride = 1, sway = 0, bounce = 1, chin = 0.7, kick = 1, roll: tiptoe = 0.8, arms } = p;
  const standing: Stance = {
    ...{
      hips: [0, -0.025, 0],
      pelvis: [0, 0, 0],
      trunk: [0, 0, 0],
      head: [0, 0, 0],
      wrists: [0, 0],
      curl: [0.4],
      spin: [0],
    },
    ...{
      left: [0, 0.2, 0.3],
      right: [0, 0.2, 0.3],
      footL: [x + 0.015, 0, 0.12, 0, 0.2],
      footR: [x + 0.015, 0, 0.12, 0, 0.2],
    },
  };
  const rest = p.rest(standing);
  const step = 0.54 * leg * stride;

  const gait = (running: 0 | 1, speed: number, seconds: number, stance: number): ((t: number) => Stance) => {
    const g: Gait = {
      ...{ speed, seconds, stance, lean: p.lean[running], bend: 0, tails: 0, armSwing: 0, low: 0 },
      ...{
        lift: (running ? 0.15 : 0.06) * leg,
        reach: (running ? 1.9 : 0.5) * leg,
        kick: (running ? 1.1 : 0.3) * kick,
        bounce: 0,
      },
    };
    return (t) => {
      const swing = Math.cos(Math.PI * 2 * t);
      const up = (1 - Math.cos(4 * Math.PI * (t - stance * 0.45))) / 2;
      const roll = wave(t, -0.02) * (0.05 + sway);
      const hop = (running ? 0.13 : 0.03) * bounce * leg;
      const low = (running ? -0.105 : -0.08) * leg;
      const foot = (phase: number, side: 1 | -1): Foot => {
        const { ball, pitch } = footAt(phase, side, g);
        return [x * (running ? 0.8 : 0.95), ball[1], ball[2], pitch * tiptoe, 0.06];
      };
      const reach = arms.swing[running] * swing;
      const bend = arms.bend[running];
      return {
        ...standing,
        hips: [wave(t, 0.03) * (0.018 + sway * 0.25), low + hop * up, 0],
        pelvis: [0, -swing * 0.14, roll],
        trunk: [g.lean, swing * (running ? 0.28 : 0.18), -roll * 1.6],
        head: [-g.lean * chin + 0.03 * Math.cos(4 * Math.PI * t), -swing * 0.12, roll * 0.5],
        left: [reach - 0.12, arms.out, bend - 0.2 * swing],
        right: [-reach - 0.12, arms.out, bend + 0.2 * swing],
        curl: [running ? 0.85 : 0.5],
        footL: foot(t, 1),
        footR: foot(t + 0.5, -1),
        ...(running && p.runArms?.(t)),
      };
    };
  };

  /** Both feet stay as long on the ground as the legs reach, so faster people make faster steps. */
  const stance = 0.58;
  const walkBeat = (step * 0.88) / (p.walk * stance);
  const walk = gait(0, p.walk, walkBeat, stance);
  const run = gait(1, p.run, p.beat, clamp((step * 0.84) / (p.run * p.beat), 0.12, 0.42));
  const loop = (name: string, seconds: number, pose: (t: number) => Stance, speed?: number): Clip => ({
    ...{ name, seconds, loop: true, pose: (t: number) => poseOf(pose(t)), ...(speed && { speed }) },
  });
  const clips: Record<(typeof MOTIONS)[number], Clip> = {
    idle: loop('idle', p.idle.seconds, p.idle.pose(rest)),
    walk: loop('walk', walkBeat, walk, p.walk),
    run: loop('run', p.beat, run, p.run),
    panic: loop(
      'panic',
      p.beat,
      (t) => {
        const s = run(t);
        return { ...s, ...p.panic(t, s) };
      },
      p.run,
    ),
    // The same steps as the run, so the one can take over from the other at any moment.
    lookBack: loop(
      'lookBack',
      p.beat,
      (t) => {
        const s = run(t);
        return {
          ...s,
          trunk: [s.trunk[0] * 0.6, s.trunk[1] * 0.4 + 0.72, s.trunk[2]],
          head: [-0.06, 1.12, 0.06],
          left: [0.5 + s.left[0] * 0.5, arms.out + 0.25, 0.9],
        };
      },
      p.run,
    ),
    reaction: { ...loop('reaction', p.reaction.seconds, p.reaction.pose(rest, leg)), loop: false },
    hide: loop('hide', 3.2, p.hide(rest, leg)),
  };
  return MOTIONS.map((name) => clips[name]);
}
