import * as THREE from 'three';
import { ball, tube } from '../../characters/shapes';
import { box, cable, rbox, rod } from '../kit/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** The tea stall, the heart of the quarter. Returns where the tea drinker stands. */
export function buildTeaStall(s: StreetBuilder): { x: number; z: number } {
  const [tx, tz] = [-4, -9];
  const p = s.at(tx, 0, tz);
  const { put, many, sign, rand } = p;
  const small = { small: true } as const;
  const soft = { view: false } as const;

  // Bamboo posts, a back wall of tin, and a roof of rusty tin on battens.
  for (const x of [-2.15, 2.15]) {
    rod(put, [x, 0, -1.1], [x, 2.75, -1.1], 0.07, '#b08d4c');
    rod(put, [x, 0, 1.3], [x, 2.45, 1.3], 0.07, '#b08d4c');
    rod(put, [x, 2.7, -1.2], [x, 2.38, 1.7], 0.05, '#8a6b3a', small);
    put(box(0.06, 1.5, 2.2), '#4f9a94', x * 0.99, 1.3, -0.05, { of: 'tin', view: false });
  }
  put(box(4.3, 2.6, 0.08), '#4f9a94', 0, 1.3, -1.2, { of: 'tin' });
  put(box(5.0, 0.07, 3.6), '#b4764a', 0, 2.72, 0.2, { of: 'tin', rx: 0.11 });
  put(box(5.0, 0.06, 0.14), '#8a6b3a', 0, 2.48, 1.95, small);
  for (const [x, z, r] of [
    [-1.5, -0.6, 0.08],
    [1.2, 0.5, 0.06],
  ])
    put(rbox(0.34, 0.12, 0.24, 0.03), '#a4553d', x, 2.84 - z * 0.11 + r * 0.2, z, { of: 'brick', small: true });
  // A sheet of blue plastic mends the leak.
  put(box(1.3, 0.03, 1.2), '#3f8fc4', 1.2, 2.77, 0.5, { rx: 0.11, small: true });

  // The counter: planks, a clay stove, the kettle, glasses, jars.
  put(box(4.2, 0.95, 0.9), '#9a6233', 0, 0.48, 0.7, { of: 'wood' });
  for (let i = 0; i < 8; i++) put(box(0.05, 0.85, 0.03), '#6f4420', -1.85 + i * 0.53, 0.5, 1.165, small);
  put(box(4.5, 0.09, 1.15), '#c98d4f', 0, 1.0, 0.72, { of: 'wood', view: false });
  put(tube(0.4, 0.46, 0.34, 12), '#b9573a', -1.45, 1.21, 0.62, { of: 'plaster', view: false });
  put(tube(0.28, 0.28, 0.03, 12), '#ff8a1f', -1.45, 1.385, 0.62, small);
  put(ball(0.33, 16, 10), '#c3ccd6', -1.45, 1.62, 0.62, { sy: 0.82, view: false });
  put(tube(0.16, 0.2, 0.08, 12), '#aeb9c6', -1.45, 1.89, 0.62, small);
  put(ball(0.05, 8, 6), '#3b3947', -1.45, 1.96, 0.62, small);
  put(tube(0.035, 0.075, 0.46, 8), '#aeb9c6', -1.07, 1.72, 0.66, { rz: -0.85, small: true });
  put(new THREE.TorusGeometry(0.26, 0.025, 5, 14, Math.PI), '#3b3947', -1.45, 1.82, 0.62, small);
  put(ball(0.24, 12, 8), '#8f95a3', -0.82, 1.2, 0.5, { sy: 0.8, small: true });
  put(tube(0.25, 0.25, 0.03, 12), '#c3ccd6', -0.82, 1.36, 0.5, small);
  put(rbox(1.15, 0.04, 0.5, 0.02), '#d5d8e2', 0.05, 1.07, 0.9, small);
  for (let i = 0; i < 8; i++) many('glass', -0.38 + (i % 4) * 0.28, 1.09, 0.78 + Math.floor(i / 4) * 0.24);
  ['#e8b15a', '#c98a4b', '#f3dfa8', '#d9713f', '#e8c98a'].forEach((c, i) =>
    many('jar', 0.9 + i * 0.3, 1.05, 0.62 + (i % 2) * 0.3, { color: c }),
  );
  put(tube(0.17, 0.17, 0.24, 12), '#ffd23c', 1.98, 1.17, 0.95, small);

  // Shelves behind, and what hangs from the roof: bananas, bread, packets.
  for (const y of [1.25, 1.8]) {
    put(box(3.8, 0.05, 0.3), '#8a5a2b', 0, y, -0.98, small);
    for (let x = -1.75; x < 1.8; x += 0.26)
      put(
        box(0.2, 0.22 + rand() * 0.16, 0.16),
        ['#e2283c', '#ffd23c', '#35c4c9', '#7b3fa0', '#fff3d6'][Math.floor(rand() * 5)],
        x,
        y + 0.18,
        -0.98,
        small,
      );
  }
  rod(put, [-2.2, 2.28, 1.45], [2.2, 2.28, 1.45], 0.03, '#b08d4c', small);
  for (const x of [-1.95, -1.6])
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      many('gourd', x + Math.cos(a) * 0.08, 2.12 - i * 0.045, 1.45 + Math.sin(a) * 0.08, {
        size: 0.6,
        ry: a,
        color: i % 4 ? '#ffd84a' : '#c9d34a',
      });
    }
  ['#e2283c', '#35c4c9', '#ff8a1f', '#7be08a', '#ff5a8a', '#ffd23c'].forEach((c, i) =>
    many('packets', 0.55 + i * 0.28, 2.27, 1.45, { color: c }),
  );
  for (let i = 0; i < 3; i++) put(rbox(0.24, 0.2, 0.14, 0.07), '#d99a55', -1.15 + i * 0.3, 2.08, 1.45, small);

  // A string of little lamps along the edge.
  cable(put, [-2.45, 2.62, 2.02], [2.45, 2.62, 2.02], 0.08, 0.012, '#26242d', small);
  for (let i = 0; i < 13; i++)
    many('bulb', -2.35 + i * 0.39, 2.54 - Math.sin((i / 12) * Math.PI) * 0.09, 2.03, {
      color: ['#ffe27a', '#ff8a8a', '#8af0c0', '#9ac8ff'][i % 4],
    });

  sign({ words: 'মামার চা স্টল', bg: '#7a1f4d' }, 0, 3.02, 1.78, 3.9, 0.74, { rx: -0.06 });
  put(box(4.0, 0.84, 0.06), '#3b3947', 0, 3.02, 1.73, { rx: -0.06, view: false });
  for (const x of [-1.8, 1.8]) rod(put, [x, 2.4, 1.6], [x, 3.4, 1.72], 0.03, '#8a6b3a', small);
  sign({ kind: 'wall', words: 'চায়ের দোকান', bg: '#4f9a94', ink: '#fff3d6' }, 0, 1.45, -1.25, 2.8, 0.7, {
    ry: Math.PI,
  });
  sign({ kind: 'menu', words: 'চা ১০ টাকা', note: 'দুধ চা ১৫|মালাই চা ৩০|উপদেশ ফ্রি' }, 1.72, 0.52, 1.2, 0.76, 0.82);
  sign({ kind: 'board', words: 'বাকি নাই', bg: '#e2283c', edge: '#fff8e0' }, -0.55, 0.55, 1.19, 0.8, 0.3, { rz: 0.05 });

  // The bench in front, worn to a shine.
  put(box(2.6, 0.08, 0.42), '#b47a40', -0.6, 0.5, 2.6, { of: 'wood' });
  for (const x of [-1.6, 0.4]) for (const z of [2.48, 2.72]) put(box(0.08, 0.48, 0.08), '#7d4a1e', x, 0.24, z, soft);
  many('glass', -1.3, 0.54, 2.6);
  p.block(0, 0.05, 4.4, 2.7, { as: 'stall' });
  p.block(-0.6, 2.6, 2.6, 0.44, { top: 0.54 });

  // A small table with plastic chairs and a game of ludo that has gone on since the morning.
  const seats = p.at(-4.45, 0, 1.2);
  seats.put(box(1.05, 0.06, 1.05), '#ffffff', 0, 0.72, 0);
  for (const [x, z] of [
    [-0.42, -0.42],
    [0.42, -0.42],
    [0.42, 0.42],
    [-0.42, 0.42],
  ])
    seats.put(box(0.07, 0.7, 0.07), '#dfe4e2', x, 0.36, z, small);
  for (const [i, c] of ['#e2283c', '#2f8f5b', '#ffd23c', '#4f7cac'].entries())
    seats.put(box(0.24, 0.02, 0.24), c, (i % 2) * 0.26 - 0.23, 0.77, Math.floor(i / 2) * 0.26 - 0.13, small);
  seats.many('glass', 0.34, 0.75, 0.3);
  seats.many('glass', -0.38, 0.75, -0.34);
  for (const [x, z, ry, c] of [
    [-1.0, 0.1, Math.PI / 2, '#d8304a'],
    [0.95, -0.2, -Math.PI / 2 - 0.3, '#2f7fd0'],
    [0.1, 1.0, Math.PI + 0.2, '#2f8f5b'],
  ] as const)
    seats.many('chair', x, 0, z, { ry, color: c });
  // The chairs stand in the way by themselves.
  seats.block(0, 0, 1.05, 1.05);
  many('chair', -2.75, 0, -0.3, { ry: Math.PI / 2, color: '#d8304a' });
  // Two crates of empty bottles wait round the corner.
  many('crate', 2.62, 0, -0.2, { ry: Math.PI / 2, color: '#e2283c' });
  many('crate', 2.62, 0.42, -0.2, { ry: Math.PI / 2 + 0.1, color: '#e2283c' });

  s.hide(tx - 2.9, tz - 1.7, -0.9, 0.5);
  s.hide(tx + 2.8, tz - 1.7, 0.9, 0.5);
  return { x: tx + 2.0, z: tz + 2.9 };
}
