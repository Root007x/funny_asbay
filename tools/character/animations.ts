import { clamp, lerp, smoothstep, type Vec } from './sdf.ts';
import type { FootPose, Pose } from './rig.ts';

export interface Clip {
  name: string;
  seconds: number;
  loop: boolean;
  /** For the gaits: the speed over the ground, in units a second, at which the feet do not slide. */
  speed?: number;
  /** t: 0 to 1. */
  pose: (t: number) => Pose;
}

const TAU = Math.PI * 2;
export const wave = (t: number, shift = 0) => Math.sin(TAU * (t + shift));

/** Runs smoothly through values that are spread evenly over 0 to 1. */
export const curve =
  (...v: number[]) =>
  (t: number): number => {
    const at = clamp(t, 0, 1) * (v.length - 1);
    const i = Math.min(Math.floor(at), v.length - 2);
    const k = at - i;
    const p = (n: number) => v[clamp(n, 0, v.length - 1)];
    const m0 = (p(i + 1) - p(i - 1)) / 2;
    const m1 = (p(i + 2) - p(i)) / 2;
    const [k2, k3] = [k * k, k * k * k];
    return (2 * k3 - 3 * k2 + 1) * p(i) + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * p(i + 1) + (k3 - k2) * m1;
  };

export interface Gait {
  speed: number;
  seconds: number;
  /** The share of a stride in which a foot is on the ground. */
  stance: number;
  lift: number;
  /** How far the feet fly out behind and ahead while in the air. */
  reach: number;
  /** How far the heel comes up behind. */
  kick: number;
  lean: number;
  bounce: number;
  low: number;
  armSwing: number;
  bend: number;
  tails: number;
}

/** One foot over a stride that begins as it touches down. On the ground it goes back exactly as fast as the body runs on. */
export function footAt(phase: number, side: 1 | -1, g: Gait): FootPose {
  const { speed, seconds, stance, lift, kick, reach } = g;
  const half = (speed * seconds * stance) / 2;
  const p = phase - Math.floor(phase);
  const x = side * lerp(0.115, 0.085, smoothstep(3, 9, speed));
  if (p < stance) {
    const u = p / stance;
    return { ball: [x, 0, half * (1 - 2 * u) + 0.02], pitch: 0.62 * smoothstep(0.45, 1, u) };
  }
  const u = (p - stance) / (1 - stance);
  // Carries on backward for a moment, and swings a little past its next step.
  const slope = -Math.min(reach, (2 * half * (1 - stance)) / stance);
  const [u2, u3] = [u * u, u * u * u];
  const z = -half * (2 * u3 - 3 * u2 + 1) + half * (3 * u2 - 2 * u3) + slope * (u3 - 2 * u2 + u) + slope * (u3 - u2);
  const y =
    lift * Math.sin(Math.PI * u) ** 1.2 + kick * 0.13 * Math.exp(-(((u - 0.32) / 0.2) ** 2)) * Math.sin(Math.PI * u);
  const pitch = curve(0.62, 0.62 + kick * 0.75, kick * 0.7, -0.12, 0)(u);
  return { ball: [x, y, z + 0.02], pitch };
}

/** Walking, running and sprinting are one movement with other numbers. The left foot touches down at 0. */
function gait(name: string, g: Gait): Clip {
  return {
    name,
    seconds: g.seconds,
    speed: g.speed,
    loop: true,
    pose: (t) => {
      const swing = Math.cos(TAU * t);
      // Lowest while a foot carries the weight, twice in each stride.
      const up = (1 - Math.cos(2 * TAU * (t - g.stance * 0.45))) / 2;
      const roll = wave(t, -0.02) * 0.05;
      return {
        hips: [wave(t, 0.03) * 0.018, g.low + g.bounce * up, 0],
        pelvis: [0, -swing * 0.16, roll],
        trunk: [g.lean, swing * 0.3, -roll * 1.6],
        head: [-g.lean * 0.72 + 0.03 * Math.cos(2 * TAU * t), -swing * 0.13, roll * 0.5],
        tails: g.tails + 0.2 * wave(2 * t, 0.2),
        armL: { x: g.armSwing * swing * 0.95 - 0.12, z: 0.2, bend: g.bend + 0.25 * swing * -1 },
        // The broom is carried upright, clear of the head.
        armR: { x: -g.armSwing * swing * 0.6 - 0.2, z: -0.36, bend: g.bend * 0.95 + 0.12 * swing },
        held: 0.62 + g.armSwing * swing * 0.42,
        carry: [0.3 + g.lean * 0.5 + g.armSwing * swing * 0.22, 0.3],
        curl: 0.85,
        feet: { L: footAt(t, 1, g), R: footAt(t + 0.5, -1, g) },
      };
    },
  };
}

const planted = (x: number, z: number, yaw: number, y = 0, pitch = 0): FootPose => ({ ball: [x, y, z], pitch, yaw });
const STAND = { L: planted(0.14, 0.13, 0.22), R: planted(-0.14, 0.1, -0.3) };
const mixFoot = (a: FootPose, b: FootPose, k: number, lift = 0): FootPose => ({
  ball: a.ball.map((v, i) => lerp(v, b.ball[i], k) + (i === 1 ? lift * Math.sin(Math.PI * k) : 0)) as unknown as Vec,
  pitch: lerp(a.pitch, b.pitch, k),
  yaw: lerp(a.yaw ?? 0, b.yaw ?? 0, k),
});

const idle: Clip = {
  name: 'idle',
  seconds: 3,
  loop: true,
  pose: (t) => {
    const breath = wave(t * 1, 0);
    return {
      hips: [0.012 * wave(t, 0.1), -0.022 + 0.006 * breath, 0],
      trunk: [0.02 - 0.022 * breath, 0.03 * wave(t, 0.2), -0.02 * wave(t, 0.1)],
      head: [0.015 * breath, 0.1 * wave(t, 0.35), 0.03 * wave(t, 0.55)],
      tails: 0.06 + 0.05 * wave(t, 0.3),
      armL: { x: 0.06 + 0.025 * breath, z: 0.2 + 0.02 * breath, bend: 0.34 },
      armR: { x: 0.02, z: -0.3 - 0.015 * breath, bend: 1.2 + 0.02 * breath },
      held: 0.42 + 0.02 * breath,
      carry: [0.14 + 0.015 * breath, 0.2 + 0.01 * breath],
      curl: 0.4,
      feet: STAND,
    };
  },
};

const jump: Clip = {
  name: 'jump',
  seconds: 0.6,
  loop: false,
  pose: (t) => ({
    // Springs off, tucks up, and stretches for the ground.
    hips: [0, curve(-0.03, 0.05, 0.04, 0.02, -0.02)(t), 0],
    trunk: [curve(0.24, -0.02, 0.12, 0.2, 0.22)(t), curve(0, 0.15, 0.1, 0.05, 0)(t), 0],
    head: [curve(-0.1, -0.24, -0.06, 0.08, 0.02)(t), 0, 0],
    tails: curve(0.1, 0.5, 0.2, 1.6, 1.4)(t),
    armL: {
      x: curve(0.5, -1.7, -1.5, -0.9, -0.4)(t),
      z: curve(0.3, 0.75, 1.0, 0.95, 0.5)(t),
      bend: curve(0.7, 0.35, 0.4, 0.5, 0.6)(t),
    },
    armR: {
      x: curve(0.3, -0.75, -0.6, -0.3, -0.1)(t),
      z: curve(-0.35, -0.7, -0.9, -0.8, -0.45)(t),
      bend: curve(1.1, 0.9, 0.9, 1, 1.1)(t),
    },
    held: 0.4,
    carry: [curve(0.3, 0.1, 0.15, 0.25, 0.2)(t), curve(0.25, 0.5, 0.55, 0.45, 0.3)(t)],
    curl: 0.3,
    feet: {
      L: {
        ball: [0.11, curve(0, 0.13, 0.3, 0.14, 0.02)(t), curve(0.1, 0.12, 0.26, 0.2, 0.14)(t)],
        pitch: curve(0.3, 0.5, 0.25, 0.1, 0.12)(t),
      },
      R: {
        ball: [-0.11, curve(0, 0.02, 0.2, 0.13, 0.02)(t), curve(0, -0.14, -0.2, -0.04, 0.06)(t)],
        pitch: curve(0.5, 1.0, 1.15, 0.6, 0.2)(t),
      },
    },
  }),
};

/** Gives way in the knees and comes up again. */
const land: Clip = {
  name: 'land',
  seconds: 0.3,
  loop: false,
  pose: (t) => {
    const down = curve(0.35, 1, 0.72, 0.25, 0)(t);
    const rest = idle.pose(0);
    return {
      ...rest,
      hips: [0, lerp(-0.022, -0.17, down), -0.03 * down],
      trunk: [0.02 + 0.36 * down, 0, 0],
      head: [-0.2 * down, 0, 0],
      tails: 0.06 + 0.9 * down,
      armL: { x: lerp(0.06, 0.35, down), z: lerp(0.2, 0.75, down), bend: lerp(0.34, 0.6, down) },
      armR: { x: lerp(0.02, 0.2, down), z: lerp(-0.3, -0.65, down), bend: 1.2 },
    };
  },
};

/** The light attack: once round with the broom held out. The legs run on underneath. */
const swing: Clip = {
  name: 'swing',
  seconds: 0.42,
  loop: false,
  pose: (t) => ({
    spin: curve(0.6, -1.2, -4.2, -5.9, -TAU)(t),
    hips: [0, curve(0, 0.1, 0.16, 0.08, 0)(t), 0],
    trunk: [0.05, curve(0.35, -0.2, -0.45, -0.35, 0)(t), 0],
    head: [0, curve(-0.2, -0.3, -0.35, -0.2, 0)(t), 0],
    tails: 1.1,
    armL: { x: curve(-0.3, -0.2, 0, 0, 0)(t), z: curve(1.3, 1.45, 1.45, 1.25, 0.5)(t), bend: 0.3 },
    armR: {
      x: curve(-1.9, -1.5, -1.45, -1.45, -0.6)(t),
      z: curve(-0.5, -0.7, -0.7, -0.6, -0.3)(t),
      bend: curve(0.6, 0.15, 0.08, 0.2, 0.9)(t),
    },
    held: curve(1.6, 2.9, 3.05, 2.9, 0.8)(t),
    carry: [0.14, 0.2, smoothstep(0.72, 1, t)],
    curl: 0.2,
  }),
};

// The cricket shot. The left side turns to the target, so the bat comes from behind and goes over the left shoulder.
const SIDE_ON = { L: planted(0.1, 0.33, -0.45), R: planted(-0.13, -0.13, -1.15) };
const lifted = (k: number): Pose => ({
  hips: [0, lerp(-0.03, -0.09, k), lerp(0, 0.03, k)],
  pelvis: [0, lerp(-0.2, -0.85, k), 0],
  trunk: [lerp(0, 0.25, k), lerp(-0.1, -0.7, k), 0],
  head: [0, lerp(0.2, 1.25, k), 0],
  tails: 0.2,
  armL: { x: -1.2, z: 0, bend: 0.7 },
  armR: { x: lerp(-0.6, -0.8, k), z: lerp(-0.4, -2.05, k), bend: lerp(0.9, 0.55, k) },
  held: lerp(1.0, 2.4, k),
  curl: 0.95,
  bothHands: smoothstep(0.1, 0.45, k),
});
const backlift: Clip = {
  name: 'backlift',
  seconds: 0.8,
  loop: false,
  pose: (t) => {
    const k = curve(0, 0.82, 0.93, 0.97, 1)(t);
    const step = smoothstep(0, 0.28, t);
    return {
      ...lifted(k),
      feet: { L: mixFoot(STAND.L, SIDE_ON.L, step, 0.07), R: mixFoot(STAND.R, SIDE_ON.R, step, 0.03) },
    };
  },
};
/** Trembling at full power. */
const ready: Clip = {
  name: 'ready',
  seconds: 0.12,
  loop: true,
  pose: (t) => {
    const p = lifted(1);
    const shake = (1 - Math.cos(TAU * t)) / 2;
    return {
      ...p,
      hips: [0, -0.09 + 0.014 * shake, 0.03],
      armR: { ...p.armR, z: p.armR.z - 0.05 * shake },
      held: (p.held ?? 0) + 0.09 * shake,
      feet: SIDE_ON,
    };
  },
};
const six: Clip = {
  name: 'six',
  seconds: 0.8,
  loop: false,
  pose: (t) => {
    const home = smoothstep(0.78, 1, t);
    const step = smoothstep(0.02, 0.22, t);
    const front = mixFoot(SIDE_ON.L, planted(0.1, 0.38, -0.25), step, 0.08);
    // The back heel comes up as the hips turn through.
    const turning = smoothstep(0.2, 0.5, t);
    const back: FootPose = mixFoot(SIDE_ON.R, planted(-0.12, -0.12, -0.2, 0, 0.85), turning);
    return {
      hips: [
        0,
        curve(-0.09, -0.1, -0.1, -0.095, -0.09, -0.085, -0.085, -0.055, -0.022)(t),
        curve(0.03, 0.04, 0.07, 0.09, 0.1, 0.1, 0.09, 0.05, 0)(t),
      ],
      pelvis: [0, curve(-0.85, -0.75, -0.45, 0.1, 0.4, 0.48, 0.48, 0.32, 0)(t), 0],
      trunk: [
        curve(0.25, 0.25, 0.12, -0.1, -0.22, -0.26, -0.24, -0.1, 0.02)(t),
        curve(-0.7, -0.6, -0.2, 0.45, 0.75, 0.85, 0.85, 0.55, 0)(t),
        0,
      ],
      head: [
        curve(0, 0.1, 0.12, -0.12, -0.3, -0.36, -0.36, -0.18, 0)(t),
        curve(1.25, 1.1, 0.5, -0.4, -0.85, -1.0, -1.0, -0.7, 0)(t),
        0,
      ],
      tails: curve(0.2, 0.3, 0.9, 1.3, 1.1, 0.6, 0.3, 0.2, 0.06)(t),
      armL: {
        x: curve(-1.2, -1, -0.7, -1.4, -2, -2.2, -2.2, -1.4, 0.06)(t),
        z: curve(0, 0, 0, 0, 0.1, 0.2, 0.2, 0.2, 0.2)(t),
        bend: 0.5,
      },
      armR: {
        x: curve(-0.8, -0.9, -0.7, -1.55, -2.5, -2.85, -2.85, -1.9, 0.02)(t),
        z: curve(-2.05, -1.45, -0.3, 0.3, 0.5, 0.58, 0.58, 0.15, -0.3)(t),
        bend: curve(0.55, 0.45, 0.12, 0.06, 0.3, 0.55, 0.6, 0.9, 1.2)(t),
      },
      held: curve(2.4, 2.6, 2.9, 3.1, 3.4, 3.8, 3.9, 2.6, 0.42)(t),
      carry: [0.14, 0.2, smoothstep(0.7, 0.9, t)],
      curl: lerp(0.95, 0.4, home),
      bothHands: 1 - smoothstep(0.7, 0.86, t),
      feet: { L: mixFoot(front, STAND.L, home, 0.05), R: mixFoot(back, STAND.R, home, 0.03) },
    };
  },
};

const cheer: Clip = {
  name: 'cheer',
  seconds: 0.75,
  loop: true,
  pose: (t) => ({
    hips: [0, curve(0, 0.42, 0.06, 0.3, 0)(t), 0],
    trunk: [-0.06, 0, curve(0.2, -0.2, 0.2, -0.2, 0.2)(t)],
    head: [-0.14, 0, curve(-0.1, 0.1, -0.1, 0.1, -0.1)(t)],
    tails: curve(0.3, 0.9, 1.3, 0.9, 0.3)(t),
    armL: { x: curve(-2.6, -3.0, -2.7, -3.0, -2.6)(t), z: 0.42, bend: curve(0.6, 0.15, 0.5, 0.15, 0.6)(t) },
    armR: { x: curve(-2.6, -3.0, -2.7, -3.0, -2.6)(t), z: -0.42, bend: curve(0.6, 0.15, 0.5, 0.15, 0.6)(t) },
    held: curve(2.7, 3.0, 2.7, 3.0, 2.7)(t),
    curl: 1,
  }),
};

export const CLIPS: Clip[] = [
  idle,
  gait('walk', {
    speed: 3.2,
    seconds: 0.36,
    stance: 0.5,
    lift: 0.07,
    reach: 0.6,
    kick: 0.35,
    lean: 0.07,
    bounce: 0.03,
    low: -0.082,
    armSwing: 0.55,
    bend: 0.6,
    tails: 0.3,
  }),
  gait('run', {
    speed: 8.4,
    seconds: 0.42,
    stance: 0.165,
    lift: 0.17,
    reach: 2.3,
    kick: 1.2,
    lean: 0.27,
    bounce: 0.17,
    low: -0.085,
    armSwing: 1.05,
    bend: 1.35,
    tails: 0.95,
  }),
  gait('sprint', {
    speed: 10.6,
    seconds: 0.36,
    stance: 0.155,
    lift: 0.2,
    reach: 2.7,
    kick: 1.4,
    lean: 0.46,
    bounce: 0.17,
    low: -0.1,
    armSwing: 1.35,
    bend: 1.5,
    tails: 1.25,
  }),
  jump,
  land,
  swing,
  backlift,
  ready,
  six,
  cheer,
];
