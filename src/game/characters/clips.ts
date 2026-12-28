import * as THREE from 'three';
import { TAU } from '../core/math';

/** Builds a clip whose values are spread evenly over its length. */
function clip(name: string, duration: number, tracks: Record<string, number[]>, smooth = true): THREE.AnimationClip {
  return new THREE.AnimationClip(
    name,
    duration,
    Object.entries(tracks).map(([path, values]) => {
      const track = new THREE.NumberKeyframeTrack(
        path,
        values.map((_, i) => (duration * i) / (values.length - 1)),
        values,
      );
      if (smooth) track.setInterpolation(THREE.InterpolateSmooth);
      return track;
    }),
  );
}

const emptyHanded = new Map<THREE.AnimationClip, THREE.AnimationClip>();

/** The same clip for somebody without a broom. three.js warns about a clip that moves what is not there. */
export function withoutBroom(clip: THREE.AnimationClip): THREE.AnimationClip {
  let bare = emptyHanded.get(clip);
  if (!bare) {
    const tracks = clip.tracks.filter((t) => !t.name.startsWith('broom.'));
    bare = tracks.length === clip.tracks.length ? clip : new THREE.AnimationClip(clip.name, clip.duration, tracks);
    emptyHanded.set(clip, bare);
  }
  return bare;
}

/** One turn in eighths. */
const HEAD_OVER_HEELS = Array.from({ length: 9 }, (_, i) => (TAU * i) / 8);

export const CLIPS = {
  idle: clip('idle', 1.6, {
    'hips.position[y]': [0, 0.05, 0],
    'armL.rotation[z]': [0.25, 0.35, 0.25],
    'armR.rotation[z]': [-0.25, -0.35, -0.25],
    'head.rotation[z]': [-0.05, 0.05, -0.05],
  }),
  run: clip('run', 0.42, {
    'legL.rotation[x]': [1.2, -1.2, 1.2],
    'legR.rotation[x]': [-1.2, 1.2, -1.2],
    'armL.rotation[x]': [-1.3, 1.2, -1.3],
    'armL.rotation[z]': [0.4, 0.4],
    'armR.rotation[x]': [0.5, -1.0, 0.5],
    'armR.rotation[z]': [-0.4, -0.4],
    'hips.position[y]': [0, 0.16, 0, 0.16, 0],
    'hips.rotation[x]': [0.26, 0.26],
    'hips.rotation[z]': [-0.08, 0.08, -0.08],
    'head.rotation[z]': [0.1, -0.1, 0.1],
  }),
  // the player's own
  walk: clip('walk', 0.7, {
    'legL.rotation[x]': [0.65, -0.65, 0.65],
    'legR.rotation[x]': [-0.65, 0.65, -0.65],
    'armL.rotation[x]': [-0.6, 0.6, -0.6],
    'armL.rotation[z]': [0.25, 0.25],
    'armR.rotation[x]': [0.3, -0.4, 0.3],
    'armR.rotation[z]': [-0.3, -0.3],
    'hips.position[y]': [0, 0.07, 0, 0.07, 0],
    'hips.rotation[x]': [0.08, 0.08],
    'hips.rotation[z]': [-0.05, 0.05, -0.05],
    'head.rotation[z]': [0.05, -0.05, 0.05],
  }),
  jump: clip('jump', 0.6, {
    'legL.rotation[x]': [0.3, -1.1, -1.0, -0.2],
    'legR.rotation[x]': [-0.3, 0.8, 0.9, 0.2],
    'armL.rotation[x]': [0.4, -2.3, -1.9, -0.8],
    'armL.rotation[z]': [0.4, 0.7, 0.9, 0.5],
    'armR.rotation[x]': [0.4, -0.5, -0.4, 0.2],
    'armR.rotation[z]': [-0.4, -0.7, -0.9, -0.5],
    'hips.rotation[x]': [0.3, 0.05, 0.1, 0.3],
    'hips.position[y]': [-0.12, 0.1, 0.08, -0.06],
    'head.rotation[x]': [0.1, -0.2, 0.1, 0.1],
  }),
  land: clip('land', 0.24, {
    'hips.position[y]': [-0.06, -0.16, 0],
    'hips.rotation[x]': [0.2, 0.3, 0.05],
    'head.rotation[x]': [0.1, 0.15, 0],
  }),
  waddle: clip('waddle', 0.44, {
    'legL.rotation[x]': [0.9, -0.9, 0.9],
    'legR.rotation[x]': [-0.9, 0.9, -0.9],
    'armL.rotation[z]': [1.5, 0.8, 1.5],
    'armR.rotation[z]': [-0.8, -1.5, -0.8],
    'hips.rotation[z]': [-0.32, 0.32, -0.32],
    'hips.rotation[x]': [-0.12, -0.12],
    'hips.position[y]': [0, 0.14, 0, 0.14, 0],
    'torso.scale[x]': [1.08, 0.94, 1.08, 0.94, 1.08],
    'torso.scale[y]': [0.92, 1.08, 0.92, 1.08, 0.92],
  }),
  flail: clip('flail', 0.36, {
    'legL.rotation[x]': [1.35, -1.35, 1.35],
    'legR.rotation[x]': [-1.35, 1.35, -1.35],
    'armL.rotation[x]': [-2.9, -2.9],
    'armR.rotation[x]': [-2.9, -2.9],
    'armL.rotation[z]': [-0.6, 0.9, -0.6],
    'armR.rotation[z]': [-0.9, 0.6, -0.9],
    'hips.rotation[x]': [0.34, 0.34],
    'hips.position[y]': [0, 0.2, 0, 0.2, 0],
    'head.rotation[z]': [0.25, -0.25, 0.25],
  }),
  hop: clip('hop', 0.34, {
    'legL.rotation[x]': [0.7, -0.7, 0.7],
    'legR.rotation[x]': [-0.7, 0.7, -0.7],
    'armL.rotation[x]': [-0.5, -0.5],
    'armL.rotation[z]': [-0.25, -0.25],
    'armR.rotation[x]': [-1.7, -2.0, -1.7],
    'armR.rotation[z]': [-0.5, -0.5],
    'hips.position[y]': [0, 0.3, 0],
    'hips.rotation[y]': [0.25, -0.25, 0.25],
    'hips.rotation[x]': [0.15, 0.15],
  }),
  stomp: clip('stomp', 0.4, {
    'legL.rotation[x]': [1, -1, 1],
    'legR.rotation[x]': [-1, 1, -1],
    'armL.rotation[x]': [-1.6, 1.4, -1.6],
    'armR.rotation[x]': [1.4, -1.6, 1.4],
    'armL.rotation[z]': [0.35, 0.35],
    'armR.rotation[z]': [-0.35, -0.35],
    'hips.rotation[z]': [-0.2, 0.2, -0.2],
    'hips.position[y]': [0, 0.12, 0, 0.12, 0],
    'head.rotation[y]': [0.4, -0.4, 0.4],
  }),
  sprint: clip('sprint', 0.32, {
    'legL.rotation[x]': [1.4, -1.4, 1.4],
    'legR.rotation[x]': [-1.4, 1.4, -1.4],
    'armL.rotation[x]': [-1.9, -2.1, -1.9],
    'armL.rotation[z]': [0.2, 0.2],
    'armR.rotation[x]': [1.5, 1.7, 1.5],
    'armR.rotation[z]': [-0.3, -0.3],
    'hips.rotation[x]': [0.55, 0.55],
    'head.rotation[x]': [-0.4, -0.4],
    'hips.position[y]': [0, 0.12, 0, 0.12, 0],
  }),
  peek: clip('peek', 2.8, {
    'hips.position[y]': [-0.12, 0.12, 0.12, -0.12],
    'head.rotation[y]': [0, 0.7, -0.7, 0.5, 0],
    'armL.rotation[x]': [-1.9, -1.9],
    'armR.rotation[x]': [-1.9, -1.9],
    'armL.rotation[z]': [-0.45, -0.45],
    'armR.rotation[z]': [0.45, 0.45],
  }),
  shock: clip('shock', 0.5, {
    'hips.position[y]': [0, 0.75, 0.3, 0],
    'armL.rotation[z]': [0.3, 2.5, 2.3, 2.4],
    'armR.rotation[z]': [-0.3, -2.5, -2.3, -2.4],
    'legL.rotation[z]': [0, 0.6, 0.2, 0],
    'legR.rotation[z]': [0, -0.6, -0.2, 0],
    'head.scale[y]': [1, 1.25, 1.1, 1.1],
  }),
  whistle: clip('whistle', 1.4, {
    'armL.rotation[x]': [0.7, 0.7],
    'armR.rotation[x]': [0.7, 0.7],
    'armL.rotation[z]': [-0.3, -0.3],
    'armR.rotation[z]': [0.3, 0.3],
    'head.rotation[z]': [-0.25, 0.25, -0.25],
    'head.rotation[x]': [-0.3, -0.3],
    'hips.rotation[z]': [0.06, -0.06, 0.06],
    'legR.rotation[x]': [0, -0.4, 0, -0.4, 0],
  }),
  sip: clip('sip', 1.8, {
    'armR.rotation[x]': [-1.2, -2.2, -2.2, -1.2],
    'armR.rotation[z]': [0.35, 0.5, 0.5, 0.35],
    'head.rotation[x]': [0, -0.25, -0.25, 0],
    'armL.rotation[z]': [0.9, 0.9],
    'hips.position[y]': [0, 0.04, 0],
  }),
  tired: clip('tired', 0.6, {
    'legL.rotation[x]': [0.7, -0.7, 0.7],
    'legR.rotation[x]': [-0.7, 0.7, -0.7],
    'hips.rotation[x]': [0.6, 0.7, 0.6],
    'armL.rotation[x]': [-0.7, -0.4, -0.7],
    'armR.rotation[x]': [-0.4, -0.7, -0.4],
    'head.rotation[z]': [0.3, -0.3, 0.3],
    'hips.position[y]': [0, 0.06, 0, 0.06, 0],
  }),
  // caught: four ways to overreact
  faint: clip('faint', 2.1, {
    'tilt.rotation[x]': [0, 0, -0.35, -1.5, -1.35, -1.52, -1.52, -1.52, -1.52],
    'tilt.position[y]': [0, 0.3, 0.2, 0.3, 0.55, 0.3, 0.3, 0.3, 0.3],
    'armR.rotation[x]': [-2.4, -2.4, -2.4, -1, 0, 0, 0, 0, 0],
    'armL.rotation[z]': [0.4, 1.4, 1.5, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6],
    'legL.rotation[x]': [0, 0, 0, -1.2, 0, -1.1, 0, -0.5, 0],
    'legR.rotation[x]': [0, 0, 0, -0.4, -1.1, 0, -0.9, 0, 0],
  }),
  beg: clip('beg', 2.1, {
    'tilt.position[y]': [0, 0.5, -0.3, -0.3, -0.3, -0.3, -0.3],
    'legL.rotation[x]': [0, 0, 1.45, 1.45, 1.45, 1.45, 1.45],
    'legR.rotation[x]': [0, 0, 1.45, 1.45, 1.45, 1.45, 1.45],
    'armL.rotation[x]': [-3, -3, -1.7, -2.4, -1.7, -2.4, -1.7],
    'armR.rotation[x]': [-3, -3, -1.7, -2.4, -1.7, -2.4, -1.7],
    'armL.rotation[z]': [0, 0, -0.45, -0.45, -0.45, -0.45, -0.45],
    'armR.rotation[z]': [0, 0, 0.45, 0.45, 0.45, 0.45, 0.45],
    'hips.rotation[x]': [0, 0, 0.1, 0.9, 0.1, 0.9, 0.1],
  }),
  fly: clip(
    'fly',
    2.1,
    {
      'tilt.position[y]': [0, 3.2, 6.4, 9.8, 13.5, 18, 24],
      'tilt.rotation[z]': [0, 2.2, 4.4, 6.6, 8.8, 11, 13.2],
      'tilt.rotation[x]': [0, 1, 2, 3, 4, 5, 6],
      'armL.rotation[z]': [2.4, 1.2, 2.4, 1.2, 2.4, 1.2, 2.4],
      'armR.rotation[z]': [-1.2, -2.4, -1.2, -2.4, -1.2, -2.4, -1.2],
      'legL.rotation[x]': [1, -1, 1, -1, 1, -1, 1],
      'legR.rotation[x]': [-1, 1, -1, 1, -1, 1, -1],
    },
    false,
  ),
  // Head over heels, about the middle of the body and not the feet.
  batted: clip(
    'batted',
    0.5,
    {
      'tilt.rotation[x]': HEAD_OVER_HEELS.map((a) => -a),
      'tilt.position[y]': HEAD_OVER_HEELS.map((a) => 1 - Math.cos(a)),
      'tilt.position[z]': HEAD_OVER_HEELS.map((a) => Math.sin(a)),
      'armL.rotation[z]': [2.4, 1.2, 2.4],
      'armR.rotation[z]': [-1.2, -2.4, -1.2],
      'legL.rotation[x]': [1, -1, 1],
      'legR.rotation[x]': [-1, 1, -1],
    },
    false,
  ),
  twirl: clip(
    'twirl',
    2.1,
    {
      'tilt.rotation[y]': [0, TAU * 1.4, TAU * 2.5, TAU * 3.2, TAU * 3.5, TAU * 3.5],
      'tilt.rotation[z]': [0, 0.25, -0.3, 0.35, 0.1, 0],
      'armL.rotation[z]': [1.6, 1.6, 1.5, 1.2, 0.8, 0.6],
      'armR.rotation[z]': [-1.6, -1.6, -1.5, -1.2, -0.8, -0.6],
      'hips.position[y]': [0, 0.1, 0, 0.1, -0.35, -0.4],
      'legL.rotation[x]': [0, 0.3, -0.3, 0, -1.4, -1.5],
      'legR.rotation[x]': [0, -0.3, 0.3, 0, -1.4, -1.5],
    },
    false,
  ),
  // the random events' people
  orate: clip('orate', 1.1, {
    'armR.rotation[x]': [-2.4, -1.5, -2.7, -1.6, -2.4],
    'armL.rotation[z]': [0.6, 1.4, 0.5, 1.2, 0.6],
    'head.rotation[z]': [-0.15, 0.15, -0.15],
    'hips.rotation[y]': [-0.35, 0.35, -0.35],
    'hips.position[y]': [0, 0.08, 0, 0.08, 0],
  }),
  weep: clip('weep', 0.7, {
    'armL.rotation[x]': [-2.3, -2.5, -2.3],
    'armR.rotation[x]': [-2.3, -2.5, -2.3],
    'armL.rotation[z]': [-0.5, -0.5],
    'armR.rotation[z]': [0.5, 0.5],
    'hips.rotation[x]': [0.25, 0.42, 0.25],
    'hips.position[y]': [-0.04, 0.05, -0.04],
    'head.rotation[z]': [-0.2, 0.2, -0.2],
  }),
  salute: clip('salute', 1.6, {
    'armR.rotation[x]': [-2.5, -2.6, -2.5],
    'armR.rotation[z]': [0.35, 0.35],
    'armL.rotation[z]': [0.12, 0.12],
    'hips.position[y]': [0, 0.03, 0],
    'head.rotation[y]': [-0.4, 0.4, -0.4],
  }),
  sneak: clip('sneak', 0.9, {
    'legL.rotation[x]': [0.9, -0.7, 0.9],
    'legR.rotation[x]': [-0.7, 0.9, -0.7],
    'armL.rotation[x]': [-1.4, -1.1, -1.4],
    'armR.rotation[x]': [-1.1, -1.4, -1.1],
    'hips.rotation[x]': [0.45, 0.45],
    'hips.position[y]': [-0.12, 0.1, -0.12, 0.1, -0.12],
    'head.rotation[y]': [0.6, -0.6, 0.6],
  }),
  snap: clip('snap', 1.2, {
    'armL.rotation[x]': [-1.7, -1.7],
    'armR.rotation[x]': [-1.7, -1.7],
    'armL.rotation[z]': [-0.35, -0.35],
    'armR.rotation[z]': [0.35, 0.35],
    'hips.position[y]': [-0.1, 0.08, -0.1],
    'hips.rotation[z]': [0.12, -0.12, 0.12],
  }),
  // the player, laid over the run
  swing: clip(
    'swing',
    0.42,
    {
      'tilt.rotation[y]': [0.6, -1.2, -4.2, -5.9, -TAU],
      'armR.rotation[x]': [-1.9, -1.5, -1.45, -1.45, -0.8],
      'armR.rotation[z]': [-0.5, -0.7, -0.7, -0.6, -0.3],
      'broom.rotation[x]': [1.6, 2.9, 3.1, 3.0, 0.9],
      'armL.rotation[z]': [1.5, 1.7, 1.7, 1.5, 0.6],
      'hips.position[y]': [0, 0.2, 0.3, 0.15, 0],
    },
    false,
  ),
  // The cricket shot. The figure turns its left side to the target, so the bat comes from behind and goes over the
  // left shoulder. The last pose of each clip is the first of the next.
  backlift: clip(
    'backlift',
    0.8,
    {
      'tilt.rotation[y]': [-0.2, -0.75, -0.8, -0.82, -0.85],
      'hips.rotation[y]': [-0.1, -0.5, -0.6, -0.65, -0.7],
      'hips.rotation[x]': [0, 0.15, 0.2, 0.22, 0.25],
      'hips.position[y]': [0, -0.06, -0.1, -0.13, -0.16],
      'head.rotation[y]': [0.2, 1.0, 1.15, 1.2, 1.25],
      'armR.rotation[x]': [-0.6, -0.8, -0.8, -0.8, -0.8],
      'armR.rotation[z]': [-0.4, -1.7, -2.0, -2.1, -2.2],
      'armL.rotation[x]': [-0.6, -1.3, -1.4, -1.4, -1.4],
      'armL.rotation[z]': [0.1, -0.9, -1.1, -1.2, -1.2],
      'broom.rotation[x]': [1.0, 2.2, 2.4, 2.4, 2.4],
      'legL.rotation[z]': [0, 0.3, 0.35, 0.35, 0.35],
      'legR.rotation[z]': [0, -0.3, -0.35, -0.35, -0.35],
    },
    false,
  ),
  ready: clip('ready', 0.12, {
    'tilt.rotation[y]': [-0.85, -0.85],
    'hips.rotation[y]': [-0.7, -0.74, -0.7],
    'hips.rotation[x]': [0.25, 0.25],
    'hips.position[y]': [-0.16, -0.13, -0.16],
    'head.rotation[y]': [1.25, 1.25],
    'armR.rotation[x]': [-0.8, -0.8],
    'armR.rotation[z]': [-2.2, -2.27, -2.2],
    'armL.rotation[x]': [-1.4, -1.4],
    'armL.rotation[z]': [-1.2, -1.27, -1.2],
    'broom.rotation[x]': [2.4, 2.5, 2.4],
    'legL.rotation[z]': [0.35, 0.35],
    'legR.rotation[z]': [-0.35, -0.35],
  }),
  six: clip(
    'six',
    0.8,
    {
      'tilt.rotation[y]': [-0.85, -0.75, -0.45, 0.1, 0.45, 0.55, 0.55, 0.4, 0.1],
      'hips.rotation[y]': [-0.7, -0.6, -0.2, 0.45, 0.75, 0.85, 0.85, 0.6, 0.1],
      'hips.rotation[x]': [0.25, 0.25, 0.1, -0.15, -0.25, -0.28, -0.25, -0.1, 0],
      'hips.position[y]': [-0.16, -0.14, -0.05, 0.14, 0.3, 0.3, 0.22, 0.06, 0],
      'head.rotation[y]': [1.25, 1.1, 0.5, -0.4, -0.9, -1.1, -1.1, -0.8, -0.1],
      'head.rotation[x]': [0, 0.1, 0.1, -0.15, -0.35, -0.4, -0.4, -0.2, 0],
      'armR.rotation[x]': [-0.8, -0.9, -0.7, -1.6, -2.6, -3.0, -3.0, -2.1, -0.5],
      'armR.rotation[z]': [-2.2, -1.5, -0.3, 0.3, 0.5, 0.6, 0.6, 0.2, -0.3],
      'armL.rotation[x]': [-1.4, -1.2, -0.7, -1.6, -2.5, -2.9, -2.9, -1.9, -0.4],
      'armL.rotation[z]': [-1.2, -0.9, -0.3, -0.1, 0.1, 0.2, 0.2, 0.2, 0.3],
      'broom.rotation[x]': [2.4, 2.6, 2.9, 3.1, 3.4, 3.8, 3.9, 2.8, 0.8],
      'legL.rotation[z]': [0.35, 0.35, 0.35, 0.35, 0.3, 0.3, 0.3, 0.2, 0],
      'legR.rotation[z]': [-0.35, -0.35, -0.35, -0.35, -0.3, -0.3, -0.3, -0.2, 0],
    },
    false,
  ),
  cheer: clip('cheer', 0.75, {
    'hips.position[y]': [0, 0.7, 0.1, 0.5, 0],
    'armR.rotation[x]': [-2.6, -3.1, -2.7, -3.1, -2.6],
    'armL.rotation[x]': [-2.6, -3.1, -2.7, -3.1, -2.6],
    'hips.rotation[z]': [0.25, -0.25, 0.25, -0.25, 0],
    'broom.rotation[x]': [2.9, 3.1, 2.9, 3.1, 2.9],
    'armL.rotation[z]': [0.4, 0.4],
    'armR.rotation[z]': [-0.4, -0.4],
  }),
};

export type ClipName = keyof typeof CLIPS;

/** The four ways to overreact when caught. */
export const REACTIONS = ['faint', 'beg', 'fly', 'twirl'] as const satisfies readonly ClipName[];
export type Reaction = (typeof REACTIONS)[number];
