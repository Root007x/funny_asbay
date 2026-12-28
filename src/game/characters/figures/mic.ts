import { ball, rbox, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** The loudspeaker man: short and square, under a horn. */
export function buildMic(p: FigureSpec): void {
  // short and square, under a loudspeaker horn
  const skin = '#b5743f';
  p.torso
    .add(rbox(0.92, 0.66, 0.6, 0.18), '#18a7b5', 0, 0.36, 0)
    .add(rbox(0.94, 0.12, 0.62, 0.05), '#ffe14d', 0, 0.34, 0)
    .add(rbox(0.5, 0.46, 0.3, 0.06), '#4b4f5c', 0, 0.46, -0.42)
    .add(tube(0.04, 0.04, 1.3, 8), '#5c606e', 0, 1.1, -0.44);
  p.head
    .add(rbox(0.86, 0.78, 0.78, 0.3), skin, 0, 0.36, 0)
    .add(rbox(0.9, 0.3, 0.82, 0.14), '#2b1a1f', 0, 0.68, -0.05)
    .add(ball(0.13), '#9d6130', 0, 0.28, 0.42)
    .add(rbox(0.5, 0.09, 0.08, 0.04), '#2b1a1f', 0, 0.16, 0.4)
    .add(tube(0.52, 0.1, 0.62, 18), '#ff4438', 0, 1.18, 0.08, { rx: 1.45 })
    .add(tube(0.44, 0.44, 0.05, 18), '#ffd9a8', 0, 1.215, 0.37, { rx: 1.45 })
    .add(ball(0.1), '#8a1f18', 0, 1.22, 0.4)
    .add(tube(0.14, 0.14, 0.24, 12), '#4b4f5c', 0, 1.13, -0.3, { rx: 1.45 });
  limb(p.armL, '#18a7b5', skin, 0.4, 0.13);
  limb(p.armR, '#18a7b5', skin, 0.4, 0.13);
  leg(p.legL, '#3d3a55', skin, 0.36, 0.15, '#111018');
  leg(p.legR, '#3d3a55', skin, 0.36, 0.15, '#111018');
  p.eye = 0.16;
  p.eyeY = 0.42;
  p.eyeZ = 0.36;
  p.mouthY = 0.06;
  p.shoulder = [0.54, 0.52];
  p.neck = 0.7;
}
