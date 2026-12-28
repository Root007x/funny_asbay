import { ball, rbox, tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** The tea stall. Returns where the tea drinker stands. */
export function buildTeaStall(s: StreetBuilder): { x: number; z: number } {
  const { put, block, hide, sign } = s;
  const tx = -4,
    tz = -9;
  put(rbox(4.2, 1.0, 1.0, 0.1), '#1f9a9a', tx, 0.5, tz + 0.7);
  put(rbox(4.5, 0.14, 1.25, 0.05), '#a5642a', tx, 1.05, tz + 0.7);
  put(rbox(4.2, 2.1, 0.2, 0.05), '#d9814b', tx, 1.05, tz - 1.2);
  for (const s of [-1, 1])
    for (const z of [tz - 1.1, tz + 1.35]) put(tube(0.07, 0.07, 2.4, 8), '#8b5a2b', tx + s * 2.15, 1.2, z);
  for (let i = 0; i < 8; i++)
    put(rbox(0.64, 0.12, 3.3, 0.05), i % 2 ? '#fff3d6' : '#e2283c', tx - 2.24 + i * 0.64, 2.5, tz + 0.15, { rx: 0.16 });
  sign('মামার চা স্টল', tx, 2.05, tz + 1.8, 3.4, 0.62, { bg: '#7a1f4d' });
  put(ball(0.32, 14, 10), '#c9d3de', tx - 1.2, 1.38, tz + 0.7, { sy: 0.85 });
  put(tube(0.04, 0.07, 0.42, 8), '#aeb9c6', tx - 0.85, 1.44, tz + 0.7, { rz: -0.9 });
  put(ball(0.08), '#3b3947', tx - 1.2, 1.68, tz + 0.7);
  for (let i = 0; i < 5; i++) {
    put(tube(0.075, 0.06, 0.18, 8), '#d5efff', tx - 0.2 + i * 0.24, 1.21, tz + 0.95);
    put(tube(0.066, 0.055, 0.12, 8), '#b4581c', tx - 0.2 + i * 0.24, 1.2, tz + 0.95);
  }
  for (let i = 0; i < 3; i++) {
    put(tube(0.14, 0.14, 0.42, 10), '#bfe3d6', tx + 1.1 + i * 0.33, 1.33, tz + 0.5);
    put(tube(0.15, 0.15, 0.07, 10), '#e2283c', tx + 1.1 + i * 0.33, 1.56, tz + 0.5);
  }
  for (let i = 0; i < 6; i++)
    put(ball(0.13, 8, 6), '#ffd23c', tx - 1.9 + i * 0.09, 2.0 - i * 0.05, tz + 1.5, { sy: 1.7 });
  put(rbox(2.6, 0.12, 0.5, 0.05), '#a5642a', tx - 0.6, 0.5, tz + 2.6);
  for (const s of [-1, 1]) put(rbox(0.12, 0.45, 0.42, 0.04), '#7d4a1e', tx - 0.6 + s, 0.23, tz + 2.6);
  block(tx, tz + 0.05, 4.4, 2.7);
  block(tx - 0.6, tz + 2.6, 2.6, 0.5);
  hide(tx - 2.9, tz - 1.7, -0.9, 0.5);
  hide(tx + 2.8, tz - 1.7, 0.9, 0.5);
  return { x: tx + 2.0, z: tz + 2.9 };
}
