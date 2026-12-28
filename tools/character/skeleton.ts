import type { Vec } from './sdf.ts';

/** The player's joints. Where each joint is while the arms point 45 degrees down. y is up, z ahead, and the figure's left is +x. */
export const JOINTS = {
  root: { parent: null, at: [0, 0, 0] },
  hips: { parent: 'root', at: [0, 0.66, 0] },
  spine: { parent: 'hips', at: [0, 0.82, 0] },
  chest: { parent: 'spine', at: [0, 1.0, 0] },
  neck: { parent: 'chest', at: [0, 1.24, 0] },
  head: { parent: 'neck', at: [0, 1.34, 0] },

  eyeL: { parent: 'head', at: [0.15, 1.685, 0.325] },
  eyeR: { parent: 'head', at: [-0.15, 1.685, 0.325] },
  pupilL: { parent: 'eyeL', at: [0.15, 1.685, 0.415] },
  pupilR: { parent: 'eyeR', at: [-0.15, 1.685, 0.415] },
  browL: { parent: 'head', at: [0.16, 1.865, 0.4] },
  browR: { parent: 'head', at: [-0.16, 1.865, 0.4] },
  mouth: { parent: 'head', at: [0, 1.475, 0.36] },
  tails: { parent: 'head', at: [0, 1.8, -0.42] },

  upperArmL: { parent: 'chest', at: [0.25, 1.15, 0] },
  foreArmL: { parent: 'upperArmL', at: [0.42, 0.98, 0] },
  handL: { parent: 'foreArmL', at: [0.575, 0.825, 0] },
  fingersL: { parent: 'handL', at: [0.655, 0.745, 0] },
  fingertipsL: { parent: 'fingersL', at: [0.685, 0.7, 0] },
  upperArmR: { parent: 'chest', at: [-0.25, 1.15, 0] },
  foreArmR: { parent: 'upperArmR', at: [-0.42, 0.98, 0] },
  handR: { parent: 'foreArmR', at: [-0.575, 0.825, 0] },
  /** Where the hand closes round something: attach held things here. Its y runs along the handle. */
  gripR: { parent: 'handR', at: [-0.594, 0.724, 0] },

  thighL: { parent: 'hips', at: [0.125, 0.62, 0] },
  shinL: { parent: 'thighL', at: [0.125, 0.36, 0] },
  footL: { parent: 'shinL', at: [0.125, 0.1, 0] },
  thighR: { parent: 'hips', at: [-0.125, 0.62, 0] },
  shinR: { parent: 'thighR', at: [-0.125, 0.36, 0] },
  footR: { parent: 'shinR', at: [-0.125, 0.1, 0] },
} as const satisfies Record<string, { parent: string | null; at: Vec }>;

/** Other people have two open hands. */
export type JointName = keyof typeof JOINTS | 'fingersR' | 'fingertipsR';
export type Skeleton = Partial<Record<JointName, { parent: JointName | null; at: Vec }>>;
export const jointAt = (name: keyof typeof JOINTS): Vec => JOINTS[name].at;
