import { INK } from '../palette';
import { ball, pill, rbox, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** The gatekeeper (events only): a peaked cap, a handlebar moustache and medals. */
export function buildGuard(p: FigureSpec): void {
  // a peaked cap, a moustache like handlebars and a whistle
  const skin = '#9c6238',
    cloth = '#b79a5b';
  p.torso
    .add(rbox(0.94, 0.86, 0.56, 0.2), cloth, 0, 0.46, 0)
    .add(rbox(0.97, 0.13, 0.6, 0.05), '#5a2f17', 0, 0.16, 0)
    .add(rbox(0.2, 0.15, 0.05, 0.03), '#ffd23c', 0, 0.16, 0.31)
    .add(rbox(0.13, 0.95, 0.05, 0.02), '#5a2f17', 0.02, 0.5, 0.29, { rz: 0.62 })
    .add(ball(0.07), '#ffd23c', 0.26, 0.6, 0.29)
    .add(ball(0.07), '#e2283c', 0.26, 0.45, 0.29)
    .add(rbox(0.3, 0.09, 0.36, 0.04), '#e2283c', 0.46, 0.88, 0)
    .add(rbox(0.3, 0.09, 0.36, 0.04), '#e2283c', -0.46, 0.88, 0);
  p.head
    .add(rbox(0.82, 0.84, 0.76, 0.34), skin, 0, 0.36, 0)
    .add(tube(0.62, 0.44, 0.3, 18), '#0b5a61', 0, 0.88, -0.02)
    .add(tube(0.45, 0.45, 0.13, 18), '#e2283c', 0, 0.7, 0)
    .add(rbox(0.66, 0.06, 0.34, 0.03), '#1d1420', 0, 0.66, 0.44, { rx: 0.28 })
    .add(ball(0.1), '#ffd23c', 0, 0.9, 0.52)
    .add(ball(0.13), '#85502c', 0, 0.28, 0.42)
    .add(pill(0.075, 0.34), INK, 0.24, 0.17, 0.42, { rz: 1.35 })
    .add(pill(0.075, 0.34), INK, -0.24, 0.17, 0.42, { rz: -1.35 })
    .add(pill(0.055, 0.16), INK, 0.5, 0.3, 0.38, { rz: 0.25 })
    .add(pill(0.055, 0.16), INK, -0.5, 0.3, 0.38, { rz: -0.25 });
  limb(p.armL, cloth, skin, 0.56, 0.13);
  limb(p.armR, cloth, skin, 0.56, 0.13);
  leg(p.legL, '#6e5a30', skin, 0.5, 0.14, '#1d1420');
  leg(p.legR, '#6e5a30', skin, 0.5, 0.14, '#1d1420');
  p.eye = 0.14;
  p.eyeY = 0.44;
  p.eyeZ = 0.35;
  p.mouthY = 0.02;
  p.shoulder = [0.56, 0.7];
  p.neck = 0.92;
}
