import { WHITE } from '../palette';
import { ball, pill, rbox, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** The hanger-on: thin and tall with a giant spoon on his back. */
export function buildChamcha(p: FigureSpec): void {
  // thin and tall with a giant spoon on his back
  const skin = '#c98d5a';
  p.torso
    .add(rbox(0.46, 0.8, 0.34, 0.14), '#ff6fa8', 0, 0.46, 0)
    .add(rbox(0.12, 0.66, 0.02, 0.01), '#d43f7d', 0, 0.48, 0.175)
    .add(rbox(0.48, 0.1, 0.36, 0.04), '#5a3218', 0, 0.08, 0)
    .add(tube(0.1, 0.12, 0.26), skin, 0, 0.94, 0)
    .add(tube(0.05, 0.06, 1.45, 8), '#c9d3de', 0.05, 0.75, -0.27, { rz: -0.25 })
    .add(ball(0.32, 14, 10), '#dfe7ef', 0.29, 1.68, -0.3, { sy: 1.3, sz: 0.3, rz: -0.25 })
    .add(ball(0.22, 12, 8), '#aeb9c6', 0.29, 1.68, -0.22, { sy: 1.3, sz: 0.2, rz: -0.25 });
  p.head
    .add(ball(0.4, 16, 14), skin, 0, 0.42, 0, { sy: 1.2 })
    .add(ball(0.13), skin, 0.42, 0.42, 0, { sx: 0.6 })
    .add(ball(0.13), skin, -0.42, 0.42, 0, { sx: 0.6 })
    .add(ball(0.41, 14, 8), '#2a1a14', 0.1, 0.7, -0.05, { sy: 0.62, rz: -0.25 })
    .add(ball(0.41, 14, 8), '#2a1a14', -0.1, 0.7, -0.05, { sy: 0.62, rz: 0.25 })
    .add(pill(0.055, 0.2), '#b07242', 0, 0.4, 0.42, { rx: -0.3 })
    .add(rbox(0.2, 0.13, 0.05, 0.02), WHITE, 0, 0.1, 0.4);
  limb(p.armL, '#ff6fa8', skin, 0.66, 0.075);
  limb(p.armR, '#ff6fa8', skin, 0.66, 0.075);
  leg(p.legL, '#7a5230', skin, 0.66, 0.085, '#23202a');
  leg(p.legR, '#7a5230', skin, 0.66, 0.085, '#23202a');
  p.eye = 0.17;
  p.eyeY = 0.5;
  p.mouthY = 0.18;
  p.shoulder = [0.28, 0.78];
  p.neck = 1.0;
}
