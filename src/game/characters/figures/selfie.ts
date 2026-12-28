import { WHITE } from '../palette';
import { ball, rbox, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** The selfie taker: a wave of hair, sunglasses and a phone on a stick. */
export function buildSelfie(p: FigureSpec): void {
  // a wave of hair, sunglasses and a phone on a stick
  const skin = '#d29a68';
  p.torso
    .add(rbox(0.58, 0.68, 0.4, 0.16), '#e8343c', 0, 0.42, 0)
    .add(rbox(0.2, 0.62, 0.42, 0.05), WHITE, 0, 0.44, 0.01)
    .add(rbox(0.46, 0.56, 0.28, 0.12), '#2c63d6', 0, 0.46, -0.32)
    .add(rbox(0.32, 0.2, 0.08, 0.04), '#ffd23c', 0, 0.36, -0.47);
  p.head
    .add(ball(0.46, 18, 14), skin, 0, 0.4, 0, { sy: 1.02 })
    .add(ball(0.47, 14, 10), '#38160f', 0, 0.48, -0.1, { sy: 0.92 })
    .add(ball(0.3, 14, 10), '#6a2a14', 0, 0.94, 0.14, { sx: 1.2, sy: 0.9 })
    .add(ball(0.24, 12, 10), '#8a3a18', 0, 1.14, 0.3)
    .add(ball(0.15, 10, 8), '#a64a1e', 0, 1.24, 0.48)
    .add(rbox(0.36, 0.16, 0.08, 0.05), '#14121c', 0.2, 0.74, 0.38, { rx: -0.6 })
    .add(rbox(0.36, 0.16, 0.08, 0.05), '#14121c', -0.2, 0.74, 0.38, { rx: -0.6 })
    .add(ball(0.09), '#b87c4c', 0, 0.34, 0.47);
  limb(p.armL, '#e8343c', skin, 0.54, 0.09);
  limb(p.armR, '#e8343c', skin, 0.54, 0.09);
  p.armL
    .add(tube(0.025, 0.025, 0.9, 6), '#d8dbe4', 0, -1.0, 0)
    .add(rbox(0.24, 0.05, 0.42, 0.02), '#15151f', 0, -1.46, 0)
    .add(rbox(0.2, 0.01, 0.36, 0.005), '#7be0ff', 0, -1.43, 0);
  leg(p.legL, '#33508f', skin, 0.6, 0.1, WHITE);
  leg(p.legR, '#33508f', skin, 0.6, 0.1, WHITE);
  p.eye = 0.17;
  p.eyeY = 0.44;
  p.shoulder = [0.34, 0.66];
  p.neck = 0.8;
}
