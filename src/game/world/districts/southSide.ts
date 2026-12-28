import * as THREE from 'three';
import { rbox, tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';
import { bus } from './bus';

/** The south side: pipes, rickshaws, a green three-wheeler, one more bus and sacks. */
export function buildSouthSide(s: StreetBuilder): void {
  const { put, block, hide, sign } = s;
  for (const [x, y, z] of [
    [-31, 0.8, 12.6],
    [-31, 0.8, 14.3],
    [-31, 2.15, 13.45],
  ]) {
    put(tube(0.85, 0.85, 4.4, 18), '#b9b4ac', x, y, z, { rz: Math.PI / 2 });
    for (const s of [-1, 1]) put(tube(0.62, 0.62, 0.04, 16), '#4a4752', x + s * 2.2, y, z, { rz: Math.PI / 2 });
  }
  block(-31, 13.45, 4.5, 3.5);
  hide(-28.0, 14.6, 0.7, -0.9);
  hide(-34.0, 14.4, -0.6, -0.9);
  function rickshaw(x: number, z: number, f = 1) {
    put(rbox(1.1, 0.6, 1.2, 0.18), '#e2283c', x, 0.85, z);
    put(rbox(0.3, 0.8, 1.2, 0.12), '#7b3fa0', x - f * 0.5, 1.25, z);
    put(new THREE.CylinderGeometry(0.85, 0.85, 1.3, 14, 1, false, 0, Math.PI), '#0b7f86', x - f * 0.1, 1.45, z, {
      rx: Math.PI / 2,
      rz: f > 0 ? Math.PI : 0,
      ry: 0,
    });
    for (const s of [-1, 1]) {
      put(new THREE.TorusGeometry(0.48, 0.06, 6, 18), '#22212b', x - f * 0.1, 0.52, z + s * 0.72);
      for (let i = 0; i < 4; i++)
        put(rbox(0.9, 0.03, 0.03, 0.01), '#d5d8e2', x - f * 0.1, 0.52, z + s * 0.72, { rz: (i * Math.PI) / 4 });
    }
    put(new THREE.TorusGeometry(0.48, 0.06, 6, 18), '#22212b', x + f * 1.75, 0.52, z);
    put(tube(0.04, 0.04, 1.8, 6), '#ffd23c', x + f * 0.95, 0.75, z, { rz: Math.PI / 2 });
    put(tube(0.04, 0.04, 0.9, 6), '#ffd23c', x + f * 1.6, 0.95, z);
    put(rbox(0.06, 0.06, 0.7, 0.02), '#d5d8e2', x + f * 1.55, 1.4, z);
    put(rbox(0.3, 0.1, 0.22, 0.04), '#22212b', x + f * 0.95, 1.1, z);
    sign('', x - f * 0.67, 0.95, z, 1.1, 0.6, { ry: (-f * Math.PI) / 2, bg: '#ffd23c', edge: '#e2283c' });
    block(x + f * 0.45, z, 3, 1.4);
  }
  rickshaw(-9, 9.6);
  rickshaw(-4.6, 11.4, -1);
  rickshaw(25.5, -0.6, -1);
  hide(-10.8, 11.2, -0.8, -0.7);
  hide(-2.6, 12.9, 0.9, -0.6);
  put(rbox(2.5, 1.0, 1.4, 0.28), '#2e9e4f', 2.4, 0.82, 11);
  put(rbox(1.7, 0.75, 1.36, 0.25), '#2e9e4f', 2.2, 1.6, 11);
  put(rbox(1.2, 0.5, 1.4, 0.05), '#27435f', 2.2, 1.6, 11);
  put(rbox(1.75, 0.12, 1.42, 0.06), '#ffd23c', 2.2, 1.98, 11);
  for (const [a, b] of [
    [-0.7, 0.6],
    [-0.7, -0.6],
    [1.05, 0],
  ])
    put(tube(0.3, 0.3, 0.2, 12), '#22212b', 2.4 + a, 0.3, 11 + b, { rx: Math.PI / 2 });
  block(2.4, 11, 2.7, 1.6);
  hide(4.6, 12.3, 0.5, -0.8);
  bus(s, 15.5, 5.1, 7.4, '#4263eb', '#e8590c', 'আসি আসি পরিবহন', 'হর্ন বাজাবেন না, চালক ঘুমায়');
  hide(10.9, 3.4, -0.9, 0.2);
  hide(20.2, 3.5, 0.9, 0.2);
  for (const [x, z] of [
    [-17, 12.8],
    [-24.6, 11.6],
    [32.5, 11.4],
  ]) {
    for (let i = 0; i < 5; i++)
      put(
        rbox(1.05, 0.5, 0.75, 0.2),
        i % 2 ? '#d9c08c' : '#c7ab72',
        x + ((i % 3) - 1) * 0.95 * (i < 3 ? 1 : 0.6),
        0.27 + (i > 2 ? 0.46 : 0),
        z + (i > 2 ? 0 : 0.05),
      );
    block(x, z, 3, 0.9);
    hide(x + 0.8, z + 1.1, 1.3, -0.1);
  }
}
