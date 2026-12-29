import * as THREE from 'three';
import { ball, rbox } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** Tarek Zia as a cartoon: short hair greying at the sides, thin glasses, a navy suit and tie. */
export function buildPlayer(p: FigureSpec): void {
  const skin = '#b87a48';
  const suit = '#22304f';
  p.torso
    .add(rbox(0.72, 0.68, 0.5, 0.2), suit, 0, 0.42, 0)
    .add(rbox(0.2, 0.36, 0.04, 0.02), '#ffffff', 0, 0.55, 0.255)
    .add(rbox(0.07, 0.34, 0.04, 0.02), '#d9b23c', 0, 0.52, 0.275)
    .add(rbox(0.66, 0.2, 0.48, 0.08), '#1d2740', 0, 0.02, 0);
  p.head
    .add(ball(0.5, 18, 14), skin, 0, 0.42, 0, { sy: 0.96 })
    .add(ball(0.1), skin, 0.49, 0.38, 0)
    .add(ball(0.1), skin, -0.49, 0.38, 0)
    .add(ball(0.51, 16, 10), '#1d1420', 0, 0.6, -0.09, { sy: 0.8 })
    .add(ball(0.17), '#8d8894', 0.4, 0.5, 0, { sy: 1.2 })
    .add(ball(0.17), '#8d8894', -0.4, 0.5, 0, { sy: 1.2 })
    .add(ball(0.1), '#a5663a', 0, 0.3, 0.5);
  p.eye = 0.14;
  p.eyeY = 0.46;
  p.eyeZ = 0.4;
  for (const x of [-1, 1]) p.head.add(new THREE.TorusGeometry(0.15, 0.018, 6, 20), '#5b6270', x * 0.157, 0.46, 0.57);
  p.head.add(rbox(0.06, 0.025, 0.025, 0.01), '#5b6270', 0, 0.49, 0.57);
  limb(p.armL, suit, skin, 0.5, 0.1);
  limb(p.armR, suit, skin, 0.5, 0.1);
  leg(p.legL, '#1d2740', skin, 0.5, 0.11, '#1d1420');
  leg(p.legR, '#1d2740', skin, 0.5, 0.11, '#1d1420');
  p.shoulder = [0.4, 0.58];
  p.neck = 0.68;
}
