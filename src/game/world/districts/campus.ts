import * as THREE from 'three';
import { ball, rbox } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** The campus gate, its walls and the notice board. */
export function buildCampus(s: StreetBuilder): void {
  const { put, block, hide, sign } = s;
  const wall = (x: number, z: number, w: number, d: number) => {
    put(rbox(w, 1.5, d, 0.05), '#c9573f', x, 0.75, z);
    put(rbox(w + 0.1, 0.18, d + 0.14, 0.05), '#f7e6c4', x, 1.56, z);
    block(x, z, w, d);
  };
  wall(25, -7.6, 6.6, 0.5);
  wall(35, -7.6, 6.6, 0.5);
  wall(21.7, -14, 0.4, 10);
  for (const s of [-1, 1]) {
    put(rbox(1.0, 3.4, 1.0, 0.1), '#f7e6c4', 30 + s * 2.2, 1.7, -7.6);
    put(rbox(1.25, 0.3, 1.25, 0.08), '#c9573f', 30 + s * 2.2, 3.45, -7.6);
    put(ball(0.36), '#ffd23c', 30 + s * 2.2, 3.85, -7.6);
    block(30 + s * 2.2, -7.6, 1, 1);
  }
  put(new THREE.TorusGeometry(2.2, 0.2, 8, 20, Math.PI), '#c9573f', 30, 3.3, -7.6, { sy: 0.55 });
  sign('গোলমাল বিশ্ববিদ্যালয়', 30, 3.55, -7.2, 4.3, 0.72, { bg: '#26547c' });
  put(rbox(3, 1.4, 0.18, 0.05), '#7d4a1e', 34.6, 1.35, -14);
  put(rbox(2.7, 1.15, 0.2, 0.03), '#f1e2b8', 34.6, 1.35, -13.98);
  block(34.6, -14, 3, 0.4);
  hide(35.0, -15, 1.4, 0.2);
  sign('ক্লাস বাতিল!', 34.6, 1.4, -13.85, 2.2, 0.8, { bg: '#e2283c', flowers: false });
  hide(24, -8.9, 0.6, 0);
  hide(36.4, -8.9, -0.8, 0);
  hide(26.6, -17.4, -0.7, 0.5);
}
