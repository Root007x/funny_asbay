import * as THREE from 'three';
import { INK, WHITE } from '../palette';
import { ball, pill, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** The petty leader: a round belly, a big moustache, a shiny head. */
export function buildNeta(p: FigureSpec): void {
  // a round belly, a big moustache, a shiny head
  const skin = '#a66a3f';
  p.torso
    .add(ball(0.62, 18, 14), '#fbf6ea', 0, 0.4, 0.06, { sy: 0.92 })
    .add(tube(0.5, 0.62, 0.42, 16), '#fbf6ea', 0, 0.02, 0.02)
    .add(ball(0.64, 16, 12), '#7b3fa0', 0.17, 0.44, 0.0, { sx: 0.78, sy: 0.84, sz: 0.97 })
    .add(ball(0.64, 16, 12), '#7b3fa0', -0.17, 0.44, 0.0, { sx: 0.78, sy: 0.84, sz: 0.97 })
    .add(new THREE.TorusGeometry(0.3, 0.035, 6, 16), '#ffc93c', 0, 0.72, 0.28, { rx: 1.1 })
    .add(ball(0.07), '#ffc93c', 0, 0.5, 0.68);
  p.head
    .add(ball(0.48, 18, 14), skin, 0, 0.4, 0, { sx: 1.08 })
    .add(ball(0.2), skin, 0, 0.12, 0.2, { sx: 1.7 })
    .add(ball(0.46, 14, 8), '#3a2a30', 0, 0.34, -0.12, { sx: 1.16, sy: 0.72 })
    .add(ball(0.13), '#955c35', 0, 0.34, 0.5)
    .add(ball(0.1), skin, 0.52, 0.36, 0)
    .add(ball(0.1), skin, -0.52, 0.36, 0)
    .add(pill(0.09, 0.22), INK, 0.17, 0.2, 0.5, { rz: 1.25 })
    .add(pill(0.09, 0.22), INK, -0.17, 0.2, 0.5, { rz: -1.25 })
    .add(ball(0.08), INK, 0.34, 0.27, 0.42)
    .add(ball(0.08), INK, -0.34, 0.27, 0.42);
  limb(p.armL, '#fbf6ea', skin, 0.44, 0.13);
  limb(p.armR, '#fbf6ea', skin, 0.44, 0.13);
  leg(p.legL, WHITE, skin, 0.42, 0.14, '#3b2418');
  leg(p.legR, WHITE, skin, 0.42, 0.14, '#3b2418');
  p.eye = 0.16;
  p.eyeY = 0.5;
  p.mouthY = 0.06;
  p.shoulder = [0.6, 0.62];
  p.neck = 0.86;
}
