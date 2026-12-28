import * as THREE from 'three';
import { tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** Road, pavements and yards, in calm colours so the people stand out. */
export function buildGround(s: StreetBuilder): void {
  const { put, flat } = s;
  flat(0, 0, 144, 110, '#c2a37c', -0.03);
  flat(0, 2, 144, 10, '#737887', 0.0);
  flat(0, -4.6, 144, 3.2, '#d6c3a3', 0.03);
  flat(0, 8.4, 144, 2.8, '#d6c3a3', 0.03);
  for (let x = -70; x < 70; x += 1.6)
    for (const z of [-3.05, 7.05])
      put(new THREE.BoxGeometry(1.5, 0.16, 0.2), Math.round(x / 1.6) % 2 ? '#f2e2b6' : '#5a5f70', x, 0.02, z);
  for (let x = -68; x < 70; x += 5) put(new THREE.BoxGeometry(2.4, 0.02, 0.22), '#f4e9c8', x, 0.012, 2);
  for (let x = -69; x < 70; x += 2)
    for (const z of [-4.6, 8.4]) put(new THREE.BoxGeometry(0.05, 0.02, 2.7), '#bda985', x, 0.035, z);
  flat(-26, -13, 24, 13.6, '#b3a89a', 0.012);
  flat(30, -14, 16.5, 12, '#7fae5a', 0.012);
  flat(30, -14, 2.6, 12.4, '#d9c6a0', 0.022);
  flat(20, 13.7, 27, 7.6, '#cdb089', 0.012);
  flat(12.5, -14, 3.2, 11, '#c9b594', 0.012);
  flat(13, -21.8, 50, 4, '#c9b594', 0.01);
  for (const [x, z, r] of [
    [-12, 4.6, 1.1],
    [9, -0.6, 0.9],
    [-29, 0.4, 0.8],
    [26, 4.4, 1.2],
  ])
    put(tube(r, r, 0.02, 18), '#8fb4cf', x, 0.012, z, { sz: 0.6 });
}
