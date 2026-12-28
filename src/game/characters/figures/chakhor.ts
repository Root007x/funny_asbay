import * as THREE from 'three';
import { WHITE } from '../palette';
import { ball, rbox, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** The tea addict: a monkey cap, a long tube lungi and a glass of tea. */
export function buildChakhor(p: FigureSpec): void {
  // a monkey cap, a long tube lungi and a glass of tea
  const skin = '#94602f';
  p.torso
    .add(rbox(0.68, 0.6, 0.46, 0.18), WHITE, 0, 0.46, 0)
    .add(rbox(0.24, 0.66, 0.5, 0.06), '#d9343f', -0.24, 0.5, 0)
    .add(rbox(0.08, 0.67, 0.51, 0.03), WHITE, -0.24, 0.5, 0)
    .add(tube(0.38, 0.4, 0.16, 14), '#1f9a6b', 0, 0.14, 0)
    .add(tube(0.4, 0.42, 0.07, 14), '#f7d774', 0, 0.03, 0)
    .add(tube(0.42, 0.45, 0.16, 14), '#1f9a6b', 0, -0.08, 0)
    .add(tube(0.45, 0.46, 0.07, 14), '#f7d774', 0, -0.19, 0);
  p.head
    .add(ball(0.47, 18, 14), skin, 0, 0.4, 0)
    .add(ball(0.52, 18, 14), '#ff7a1a', 0, 0.44, -0.09)
    .add(new THREE.TorusGeometry(0.4, 0.085, 8, 20), '#e85d04', 0, 0.38, 0.27)
    .add(ball(0.17), '#ffe08a', 0, 1.0, -0.08)
    .add(ball(0.12), '#7d4f24', 0, 0.32, 0.49);
  limb(p.armL, skin, skin, 0.48, 0.1);
  limb(p.armR, skin, skin, 0.48, 0.1);
  p.armR
    .add(tube(0.1, 0.075, 0.2, 10), '#d5efff', 0, -0.56, 0.16)
    .add(tube(0.092, 0.08, 0.13, 10), '#b4581c', 0, -0.545, 0.16);
  leg(p.legL, '#1f9a6b', skin, 0.4, 0.13, '#2e6fd8');
  leg(p.legR, '#1f9a6b', skin, 0.4, 0.13, '#2e6fd8');
  p.eye = 0.16;
  p.eyeY = 0.44;
  p.shoulder = [0.4, 0.64];
  p.neck = 0.74;
}
