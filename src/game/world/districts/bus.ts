import type * as THREE from 'three';
import { ball, rbox, tube, type PartTransform } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** A bus: long along x, or along z when turned. */
export function bus(
  s: StreetBuilder,
  x: number,
  z: number,
  len: number,
  col: string,
  roof: string,
  name: string,
  words: string,
  turned = false,
): void {
  const { put, block, sign } = s;
  const w = 2.7,
    h = 1.95,
    o: PartTransform = turned ? { ry: Math.PI / 2 } : {},
    P = (g: THREE.BufferGeometry, c: string, a: number, y: number, b: number, e: PartTransform = {}) =>
      put(g, c, turned ? x + b : x + a, y, turned ? z - a : z + b, { ...e, ry: (e.ry || 0) + (o.ry || 0) });
  P(rbox(len, h, w, 0.32), col, 0, 0.5 + h / 2, 0);
  P(rbox(len - 0.3, 0.26, w - 0.25, 0.12), roof, 0, 2.52, 0);
  P(rbox(len + 0.04, 0.2, w + 0.06, 0.06), '#ffd23c', 0, 1.42, 0);
  P(rbox(len + 0.1, 0.22, w + 0.1, 0.08), '#3b3947', 0, 0.55, 0);
  const n = Math.floor((len - 1.6) / 1.05);
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1])
      P(rbox(0.86, 0.62, 0.06, 0.05), '#27435f', -len / 2 + 1.25 + i * 1.05, 1.92, s * (w / 2 + 0.01));
  P(rbox(0.06, 0.85, w - 0.5, 0.05), '#9fd4ea', len / 2 + 0.01, 1.85, 0);
  P(rbox(0.06, 0.6, w - 0.8, 0.05), '#27435f', -len / 2 - 0.01, 1.9, 0);
  for (const s of [-1, 1]) {
    P(ball(0.17, 10, 8), '#fff2b0', len / 2, 0.98, s * 0.95);
    P(rbox(0.05, 0.22, 0.3, 0.04), '#e2283c', -len / 2 - 0.02, 0.98, s * 0.95);
    for (const a of [-len * 0.31, len * 0.31]) {
      P(tube(0.46, 0.46, 0.34, 16), '#22212b', a, 0.46, s * (w / 2 - 0.1), { rx: Math.PI / 2 });
      P(tube(0.2, 0.2, 0.36, 10), '#d5d8e2', a, 0.46, s * (w / 2 - 0.1), { rx: Math.PI / 2 });
    }
  }
  for (let i = 0; i < 3; i++)
    P(
      rbox(0.9, 0.42, 1.0, 0.12),
      ['#c8553d', '#4f7cac', '#e0a93b'][i],
      -len / 4 + i * 1.15,
      2.82,
      ((i % 2) - 0.5) * 0.8,
    );
  const y = 1.02,
    hgt = 0.62;
  if (turned) {
    sign(name, x, 1.22, z + len / 2 + 0.06, 2.1, 0.5, { bg: '#7a1f4d' });
    block(x, z, w, len);
  } else {
    sign(name, x, y, z + w / 2 + 0.075, len * 0.56, hgt, { bg: roof });
    if (words)
      sign(words, x, 2.62, z + w / 2 - 0.02, len * 0.5, 0.4, {
        bg: '#fff3c9',
        edge: '#e2283c',
        ink: '#ffd23c',
        flowers: false,
        rx: -0.35,
      });
    block(x, z, len, w);
  }
}
