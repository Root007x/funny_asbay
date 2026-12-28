import * as THREE from 'three';
import { ball, tube } from '../../characters/shapes';
import { bench, boundaryWall, cat, flowerBed, posters } from '../kit/furniture';
import { box } from '../kit/shapes';
import { bicycle } from '../kit/vehicles';
import type { StreetBuilder } from '../StreetBuilder';

/** The university: a gate, brick walls, a lawn, a flag and a notice board. */
export function buildCampus(s: StreetBuilder): void {
  const { put, block, blockRound, hide, sign, many } = s;
  const brick = { brick: true, wall: '#b5533c', trim: '#ecdcbb', h: 1.7 };
  boundaryWall(s.at(25, 0, -7.6), 6.6, brick);
  boundaryWall(s.at(35, 0, -7.6), 6.6, brick);
  boundaryWall(s.at(21.7, 0, -14, Math.PI / 2), 10, brick);
  boundaryWall(s.at(24.6, 0, -20.2), 5.6, brick);
  boundaryWall(s.at(35.4, 0, -20.2), 5.2, brick);

  for (const side of [-1, 1]) {
    const x = 30 + side * 2.2;
    put(box(1.0, 3.7, 1.0), '#b5533c', x, 1.85, -7.6, { of: 'brick' });
    put(box(1.3, 0.28, 1.3), '#ecdcbb', x, 3.8, -7.6, { of: 'concrete', view: false });
    put(box(1.12, 0.2, 1.12), '#ecdcbb', x, 0.9, -7.6, { of: 'concrete', view: false });
    put(ball(0.34, 14, 10), '#ffd23c', x, 4.2, -7.6, { view: false });
    block(x, -7.6, 1.1, 1.1, { as: 'wall' });
  }
  put(new THREE.TorusGeometry(2.2, 0.22, 8, 22, Math.PI), '#ecdcbb', 30, 3.7, -7.6, {
    sy: 0.55,
    of: 'plaster',
    view: false,
  });
  put(box(4.5, 0.82, 0.1), '#3b3947', 30, 3.95, -7.28);
  sign({ words: 'গোলমাল বিশ্ববিদ্যালয়', bg: '#26547c' }, 30, 3.95, -7.2, 4.4, 0.76);

  // The flag on the lawn, in a ring of flowers.
  put(tube(1.0, 1.15, 0.3, 18), '#c9beab', 26, 0.15, -14.2, { of: 'concrete' });
  put(tube(0.05, 0.07, 6, 8), '#e9edf2', 26, 3.2, -14.2);
  put(ball(0.09, 8, 6), '#ffd23c', 26, 6.25, -14.2, { small: true });
  for (const turn of [0, Math.PI]) s.at(26.86, 5.5, -14.2, turn).sign({ kind: 'flag' }, 0, 0, 0.004, 1.65, 1.0);
  for (let i = 0; i < 12; i++)
    many('flower', 26 + Math.cos(i * 0.52) * 0.8, 0.3, -14.2 + Math.sin(i * 0.52) * 0.8, {
      color: i % 2 ? '#e2283c' : '#fffaf0',
    });
  blockRound(26, -14.2, 0.1, { as: 'pole' });
  blockRound(26, -14.2, 1.12, { top: 0.3 });

  put(box(3, 1.5, 0.14), '#7d4a1e', 34.6, 1.45, -14, { of: 'wood' });
  put(box(2.75, 1.25, 0.16), '#c9a56a', 34.6, 1.45, -13.98, { view: false });
  for (const x of [33.3, 35.9]) put(box(0.12, 2.3, 0.14), '#5a3a1e', x, 1.15, -14);
  put(box(3.4, 0.08, 0.7), '#b5573f', 34.6, 2.35, -13.9, { of: 'tin', rx: 0.2, view: false });
  block(34.6, -14, 3, 0.4);
  sign({ words: 'ক্লাস বাতিল!', bg: '#e2283c', flowers: false }, 34.25, 1.65, -13.88, 1.7, 0.62);
  posters(s.at(35.55, 0, -13.89), 0, 1.45, [{ words: 'পরীক্ষা', note: 'আবার পেছাল', bg: '#26547c' }]);
  for (const [x, y, c] of [
    [33.6, 1.05, '#fff8e0'],
    [34.1, 1.02, '#ffd6e2'],
    [34.7, 1.06, '#d6efff'],
  ] as const)
    put(box(0.36, 0.3, 0.02), c, x, y, -13.88, { rz: 0.05, small: true });
  hide(35.0, -15, 1.4, 0.2);
  hide(24, -8.9, 0.6, 0);
  hide(36.4, -8.9, -0.8, 0);
  hide(26.6, -17.4, -0.7, 0.5);

  flowerBed(s.at(26, 0, -10.8), 2.6, 0.9);
  flowerBed(s.at(34.6, 0, -10.6), 3, 0.9);
  bench(s.at(33.8, 0, -17.2));
  bench(s.at(23.2, 0, -15.6, Math.PI / 2));
  bicycle(s.at(27.4, 0, -8.7).at(0, 0, 0, 0.04));
  cat(s.at(36.6, 1.84, -7.6), '#5a5560');
  for (let i = 0; i < 5; i++) many('bush', 22.5 + i * 1.1, 0, -19.5, { ry: i, size: 1 });
  for (const turn of [0, Math.PI])
    s.at(24.6, 0, -20.2, turn).sign(
      { kind: 'wall', words: 'জ্ঞানই আলো', note: 'লোডশেডিং ছাড়া' },
      0,
      0.95,
      0.17,
      2.4,
      0.9,
    );
}
