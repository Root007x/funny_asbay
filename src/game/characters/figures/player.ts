import * as THREE from 'three';
import { WHITE } from '../palette';
import { ball, rbox, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** Jharu Bhai: a red headband, a yellow shirt and a striped lungi. */
export function buildPlayer(p: FigureSpec): void {
  const skin = '#b87a48';
  p.torso
    .add(rbox(0.72, 0.62, 0.5, 0.2), '#ffd21f', 0, 0.4, 0)
    .add(rbox(0.5, 0.1, 0.52, 0.05), '#ff8a1f', 0, 0.42, 0.01)
    .add(tube(0.36, 0.42, 0.14, 14), '#1c6fd1', 0, 0.09, 0)
    .add(tube(0.42, 0.46, 0.12, 14), '#f4f4ff', 0, -0.03, 0)
    .add(tube(0.46, 0.49, 0.14, 14), '#1c6fd1', 0, -0.15, 0)
    .add(rbox(0.2, 0.16, 0.14, 0.05), '#0f4f9e', 0, 0.12, 0.38);
  p.head
    .add(ball(0.5, 18, 14), skin, 0, 0.42, 0, { sy: 0.96 })
    .add(ball(0.1), skin, 0.49, 0.38, 0)
    .add(ball(0.1), skin, -0.49, 0.38, 0)
    .add(ball(0.51, 16, 8), '#1d1420', 0, 0.55, -0.08, { sy: 0.86 })
    .add(tube(0.515, 0.525, 0.15, 18), '#e2283c', 0, 0.66, 0)
    .add(tube(0.52, 0.522, 0.04, 18), WHITE, 0, 0.66, 0)
    .add(rbox(0.1, 0.34, 0.06, 0.03), '#e2283c', 0.12, 0.52, -0.54, { rz: 0.4 })
    .add(rbox(0.1, 0.3, 0.06, 0.03), '#e2283c', -0.08, 0.5, -0.55, { rz: -0.4 })
    .add(new THREE.ConeGeometry(0.13, 0.34, 7), '#1d1420', 0.02, 1.02, 0.05, { rx: 0.5 })
    .add(new THREE.ConeGeometry(0.11, 0.3, 7), '#1d1420', -0.15, 0.98, 0, { rz: 0.5 })
    .add(new THREE.ConeGeometry(0.11, 0.3, 7), '#1d1420', 0.18, 0.98, 0, { rz: -0.5 })
    .add(ball(0.1), '#a5663a', 0, 0.36, 0.5);
  limb(p.armL, '#ffd21f', skin, 0.5, 0.1);
  limb(p.armR, '#ffd21f', skin, 0.5, 0.1);
  leg(p.legL, skin, skin, 0.5, 0.1, '#7a3b1c');
  leg(p.legR, skin, skin, 0.5, 0.1, '#7a3b1c');
  p.eye = 0.17;
  p.eyeY = 0.44;
  p.shoulder = [0.4, 0.58];
  p.neck = 0.68;
}
