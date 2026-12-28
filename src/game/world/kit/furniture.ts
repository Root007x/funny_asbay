import * as THREE from 'three';
import { ball, tube } from '../../characters/shapes';
import type { SignKind, SignLook } from '../signPainter';
import type { Place } from '../StreetBuilder';
import { bow, box, cable, rbox, rod } from './shapes';

const small = { small: true } as const;
const soft = { view: false } as const;
/** High enough that the lowest wire hangs above the camera. */
const POLE_HEIGHT = 8.5;

/** A street lamp; its arm reaches toward +z. */
export function lamp(p: Place, height = 6.2): void {
  const { put, blockRound } = p;
  put(tube(0.07, 0.11, height, 8), '#5d6b74', 0, height / 2, 0);
  put(tube(0.2, 0.24, 0.5, 8), '#7d8a92', 0, 0.25, 0, { of: 'concrete' });
  rod(put, [0, height - 0.1, 0], [0, height + 0.3, 1.5], 0.05, '#5d6b74', soft);
  put(rbox(0.3, 0.14, 0.75, 0.06), '#3f4a52', 0, height + 0.32, 1.75, soft);
  put(box(0.22, 0.04, 0.6), '#fff4c9', 0, height + 0.24, 1.75, small);
  blockRound(0, 0, 0.22, { as: 'pole' });
}

/** A concrete electric pole. Its cross-arms lie along z, so wires run along x. */
export function electricPole(p: Place, { transformer = false, height = POLE_HEIGHT } = {}): void {
  const { put, blockRound, many } = p;
  put(new THREE.CylinderGeometry(0.11, 0.17, height, 6), '#b7ae9f', 0, height / 2, 0, { of: 'concrete' });
  for (const y of [height - 0.35, height - 1.1]) {
    put(box(0.1, 0.1, 1.9), '#6f6257', 0, y, 0, soft);
    for (const z of [-0.8, -0.3, 0.3, 0.8]) put(tube(0.045, 0.06, 0.18, 6), '#e9e2d2', 0, y + 0.13, z, small);
  }
  // Coils of cable nobody dares to touch.
  for (let i = 0; i < 3; i++)
    put(
      new THREE.TorusGeometry(0.3 + i * 0.05, 0.022, 4, 16),
      '#1d1b23',
      0.16 + i * 0.03,
      height - 2.2 - i * 0.12,
      0.05,
      { ry: Math.PI / 2 + 0.2 * i, ...small },
    );
  put(rbox(0.3, 0.55, 0.42, 0.04), '#8d99a3', 0.18, 2.3, 0, small);
  if (transformer) {
    put(tube(0.36, 0.36, 0.95, 12), '#6b7a74', 0.1, height - 2.4, 0.62, soft);
    for (let i = 0; i < 5; i++) put(box(0.06, 0.7, 0.86), '#5a6862', -0.12 + i * 0.11, height - 2.4, 0.62, small);
    put(box(0.12, 0.12, 1.2), '#6f6257', 0, height - 3, 0.4, soft);
  } else many('crow', 0, height - 0.24, -0.55, { ry: 1.2 });
  blockRound(0, 0, 0.2, { as: 'pole' });
}

/** Bundles of wires between two poles made by electricPole(). */
export function wires(
  p: Place,
  a: readonly [number, number],
  b: readonly [number, number],
  height = POLE_HEIGHT,
): void {
  const { put, rand } = p;
  for (const y of [height - 0.2, height - 0.95])
    for (const z of [-0.8, -0.3, 0.3, 0.8]) {
      if (rand() < 0.12) continue;
      cable(put, [a[0], y, a[1] + z], [b[0], y, b[1] + z], 0.3 + rand() * 0.35, 0.022, '#25222b', small);
    }
  for (let i = 0; i < 4; i++)
    cable(
      put,
      [a[0], height - 1.8 - i * 0.08, a[1]],
      [b[0], height - 1.8 - i * 0.08, b[1]],
      0.35 + rand() * 0.35,
      0.028,
      '#1a181f',
      small,
    );
}

/** Two posts and a line of paper flags are drawn in scenery; this is only a traffic sign on its post. */
export function trafficSign(p: Place, kind: SignKind, words: string, note?: string): void {
  const { put, sign, blockRound } = p;
  put(tube(0.05, 0.05, 2.9, 7), '#e9edf2', 0, 1.45, 0);
  for (let i = 0; i < 3; i++) put(tube(0.054, 0.054, 0.3, 7), '#26242d', 0, 0.35 + i * 0.6, 0, small);
  put(tube(kind === 'warn' ? 0.2 : 0.4, kind === 'warn' ? 0.2 : 0.4, 0.03, 12), '#8f95a3', 0, 2.75, 0.045, {
    rx: Math.PI / 2,
    ...small,
  });
  sign({ kind, words }, 0, 2.75, 0.08, 0.95, 0.95);
  if (note) {
    put(box(1.0, 0.34, 0.04), '#8f95a3', 0, 2.05, 0.045, small);
    sign({ kind: 'board', words: note, bg: '#1f5fa8', edge: '#ffffff', flowers: false }, 0, 2.05, 0.08, 0.96, 0.3);
  }
  blockRound(0, 0, 0.12, { as: 'pole' });
}

export function bench(p: Place, color = '#a5642a'): void {
  const { put, block } = p;
  for (const z of [-0.15, 0.05, 0.25]) put(box(2.2, 0.07, 0.16), color, 0, 0.55, z, { of: 'wood', view: false });
  for (const y of [0.85, 1.08]) put(box(2.2, 0.15, 0.06), color, 0, y, -0.28, { of: 'wood', rx: -0.12, view: false });
  for (const s of [-1, 1]) {
    put(box(0.12, 0.52, 0.5), '#c9beab', s * 0.85, 0.27, 0.05, { of: 'concrete' });
    put(box(0.08, 0.75, 0.08), '#5d6b74', s * 0.85, 0.85, -0.3, { rx: -0.12, ...small });
  }
  // One can stand on the seat, but the back is in the way.
  block(0, 0.04, 2.3, 0.62, { top: 0.59 });
  block(0, -0.29, 2.2, 0.12);
}

/** A city dustbin that swings on its posts, with what missed it. */
export function dustbin(p: Place, color = '#2f8f5b'): void {
  const { put, block, sign, rand } = p;
  put(new THREE.CylinderGeometry(0.36, 0.28, 0.75, 12, 1, true), color, 0, 0.72, 0);
  put(new THREE.CircleGeometry(0.3, 12), '#2b2630', 0, 0.95, 0, { rx: -Math.PI / 2, ...small });
  put(new THREE.TorusGeometry(0.36, 0.035, 5, 16), '#e9edf2', 0, 1.09, 0, { rx: Math.PI / 2, ...small });
  for (const s of [-1, 1]) rod(put, [s * 0.42, 0, 0], [s * 0.42, 1.0, 0], 0.035, '#5d6b74', small);
  sign({ kind: 'board', words: 'আমাকে ব্যবহার করুন', bg: color, edge: '#ffffff' }, 0, 0.74, 0.35, 0.56, 0.22);
  for (let i = 0; i < 7; i++) {
    const a = rand() * 6.3;
    const r = 0.45 + rand() * 0.5;
    put(
      box(0.14, 0.03, 0.1),
      ['#ffd23c', '#e2283c', '#fffaf0', '#4f7cac'][i % 4],
      Math.cos(a) * r,
      0.03,
      Math.sin(a) * r,
      { ry: a, ...small },
    );
  }
  block(0, 0, 0.9, 0.7);
}

/** Three heaps of rubbish bags with a crow on top. */
export function rubbish(p: Place): void {
  const { put, many, block } = p;
  for (const [x, z, r, c] of [
    [-0.5, 0, 0.42, '#2b2733'],
    [0.3, 0.12, 0.5, '#37506b'],
    [0.05, -0.3, 0.38, '#2b2733'],
    [-0.1, 0.35, 0.3, '#c9c2ae'],
  ] as const)
    put(ball(r, 9, 7), c, x, r * 0.72, z, { sy: 0.85 });
  many('crow', 0.3, 0.85, 0.12, { ry: 2.2 });
  block(0, 0, 1.6, 1);
}

/** A low iron railing along x, with its middle at the origin. */
export function guardRail(p: Place, len: number, color = '#e9edf2', stripe = '#e2283c'): void {
  const { put, block } = p;
  const n = Math.max(1, Math.round(len / 1.6));
  for (let i = 0; i <= n; i++) put(tube(0.05, 0.05, 1.0, 6), i % 2 ? stripe : color, -len / 2 + (len * i) / n, 0.5, 0);
  for (const y of [0.55, 0.95]) put(box(len, 0.07, 0.07), y > 0.6 ? stripe : color, 0, y, 0, soft);
  block(0, 0, len, 0.2, { top: 0.99 });
}

/** Concrete road barrier, painted yellow and black. */
export function barrier(p: Place, len: number): void {
  const { put, block } = p;
  put(box(len, 0.35, 0.7), '#cbbfa9', 0, 0.17, 0, { of: 'concrete' });
  const n = Math.round(len / 0.6);
  for (let i = 0; i < n; i++)
    put(box(len / n, 0.7, 0.4), i % 2 ? '#2a2a33' : '#ffc928', -len / 2 + (len / n) * (i + 0.5), 0.68, 0, {
      of: 'concrete',
    });
  block(0, 0, len, 0.8);
}

/** A wall along x with a coping, seen from both sides. */
export function boundaryWall(
  p: Place,
  len: number,
  { h = 1.7, wall = '#d9cdb4', trim = '#b5573f', brick = false } = {},
): void {
  const { put, block } = p;
  put(box(len, h, 0.3), wall, 0, h / 2, 0, { of: brick ? 'brick' : 'plaster' });
  put(box(len + 0.08, 0.14, 0.44), trim, 0, h + 0.07, 0, { of: 'concrete', view: false });
  const n = Math.max(1, Math.round(len / 3));
  for (let i = 0; i <= n; i++)
    put(box(0.36, h + 0.12, 0.42), trim, -len / 2 + (len * i) / n, h / 2 + 0.06, 0, { of: 'concrete', view: false });
  block(0, 0, len, 0.42, { as: 'wall' });
}

/** Bills pasted side by side on a wall at z = 0, some of them crooked. */
export function posters(p: Place, x: number, y: number, looks: readonly SignLook[]): void {
  looks.forEach((look, i) => {
    const lean = (p.rand() - 0.5) * 0.14;
    p.sign({ kind: 'poster', ...look }, x + i * 0.98, y + (p.rand() - 0.5) * 0.12, 0.02 + (i % 2) * 0.008, 0.86, 1.16, {
      rz: lean,
    });
  });
}

/** A raised bed with bricks round it, w by d. */
export function flowerBed(p: Place, w: number, d: number): void {
  const { put, many, block, rand } = p;
  put(box(w, 0.34, d), '#b5573f', 0, 0.17, 0, { of: 'brick' });
  put(box(w - 0.24, 0.06, d - 0.24), '#6b4a30', 0, 0.34, 0, { of: 'earth', ...soft });
  for (let x = -w / 2 + 0.4; x < w / 2 - 0.2; x += 0.5) {
    many('flower', x, 0.34, (rand() - 0.5) * (d - 0.5), {
      color: ['#ff5a8a', '#ff8a1f', '#fffaf0', '#e2283c'][Math.floor(rand() * 4)],
      size: 0.9 + rand() * 0.5,
    });
    if (rand() < 0.5) many('bush', x, 0.3, (rand() - 0.5) * (d - 0.5), { size: 0.55 + rand() * 0.3, ry: rand() * 6 });
  }
  block(0, 0, w, d, { top: 0.37 });
}

export type TreeKind = 'shade' | 'flame' | 'palm' | 'banana';

/** A tree with its feet in a brick ring. 'flame' is a krishnachura in bloom, 'palm' a coconut. */
export function tree(p: Place, kind: TreeKind, size = 1): void {
  const { put, many, blockRound, blockView, rand } = p;
  const turn = rand() * 6;
  if (kind === 'palm') {
    let [x, y] = [0, 0];
    for (let i = 0; i < 6; i++) {
      const next = x + 0.05 + i * 0.05;
      rod(put, [x, y, 0], [next, y + 0.95 * size, 0], 0.17 - i * 0.012, i % 2 ? '#9a7b57' : '#8a6b49', {
        sides: 8,
        view: false,
      });
      [x, y] = [next, y + 0.95 * size];
    }
    for (let i = 0; i < 9; i++) {
      const a = turn + (i / 9) * Math.PI * 2;
      const leaf = new THREE.ConeGeometry(0.34, 2.5, 4, 3).translate(0, 1.25, 0).scale(1, 1, 0.12);
      const q = leaf.attributes.position;
      // Each leaf bends down along its length.
      for (let k = 0; k < q.count; k++) q.setZ(k, q.getZ(k) + q.getY(k) ** 2 * 0.2);
      leaf.computeVertexNormals();
      leaf.rotateX(1.05).rotateY(a);
      put(leaf, i % 2 ? '#5a9a42' : '#74b34f', x, y, 0, soft);
    }
    for (let i = 0; i < 5; i++)
      put(ball(0.17, 8, 6), '#7c9a3a', x + Math.cos(i * 1.3) * 0.25, y - 0.15, Math.sin(i * 1.3) * 0.25, small);
    blockRound(0.05, 0, 0.27, { as: 'tree' });
    return;
  }
  if (kind === 'banana') {
    for (let i = 0; i < 3; i++) {
      const [x, z] = [Math.cos(turn + i * 2.1) * 0.35, Math.sin(turn + i * 2.1) * 0.35];
      put(tube(0.1, 0.15, 1.7, 8), '#a9b86a', x, 0.85, z, soft);
      for (let k = 0; k < 6; k++) {
        const leaf = new THREE.PlaneGeometry(0.5, 1.7, 2, 5).translate(0, 0.85, 0);
        const q = leaf.attributes.position;
        for (let v = 0; v < q.count; v++) q.setZ(v, q.getY(v) ** 2 * 0.28 + Math.abs(q.getX(v)) * 0.35);
        leaf.computeVertexNormals();
        // Seen from both sides.
        const under = leaf.clone();
        const order = under.index!;
        for (let v = 0; v < order.count; v += 3) {
          const first = order.getX(v);
          order.setX(v, order.getX(v + 1));
          order.setX(v + 1, first);
        }
        for (const [g, c] of [
          [leaf, k % 2 ? '#6fb84f' : '#86c95a'],
          [under, '#5a9f43'],
        ] as const)
          put(g.rotateX(0.35).rotateY(turn + k * 1.05 + i), c, x, 1.6, z, soft);
      }
    }
    blockRound(0, 0, 0.5, { as: 'tree' });
    return;
  }
  put(tube(0.2 * size, 0.32 * size, 2.6 * size, 9), '#7a5a3f', 0, 1.3 * size, 0, { of: 'wood', view: false });
  for (let i = 0; i < 3; i++) {
    const a = turn + i * 2.1;
    rod(
      put,
      [0, 2.2 * size, 0],
      [Math.cos(a) * 1.0 * size, 3.3 * size, Math.sin(a) * 1.0 * size],
      0.1 * size,
      '#7a5a3f',
      soft,
    );
  }
  put(new THREE.TorusGeometry(0.62, 0.13, 6, 14), '#b5573f', 0, 0.16, 0, { rx: Math.PI / 2, of: 'brick', view: false });
  put(tube(0.6, 0.6, 0.1, 14), '#6b4a30', 0, 0.12, 0, { of: 'earth', view: false });
  const greens = ['#58a045', '#6db350', '#4a9148', '#82c25c', '#62aa4a', '#4f9a4b', '#76bb55'];
  const reds = ['#e8432e', '#f2622f', '#5f9f45', '#e03a2f', '#6db350', '#ef5a34', '#d93a35'];
  const colors = kind === 'flame' ? reds : greens;
  const flat = kind === 'flame' ? 0.55 : 0.8;
  for (let i = 0; i < 7; i++) {
    const a = turn + i * 1.05;
    const r = i ? 1.05 * size : 0;
    const s = (i ? 0.92 : 1.25) * size * (0.92 + rand() * 0.2);
    many('leaves', Math.cos(a) * r, (3.55 + (i ? (i % 2) * 0.35 : 0.7)) * size, Math.sin(a) * r, {
      size: [s, s * flat, s],
      ry: a,
      color: colors[i],
    });
  }
  // The trunk, in a brick ring one can hop onto.
  blockRound(0, 0, 0.32 * size, { as: 'tree' });
  blockRound(0, 0, 0.72, { as: 'tree', top: 0.28 });
  const wide = 1.6 * size;
  // The crown is instanced, so it says itself where it is.
  blockView({ x0: -wide, x1: wide, y0: 2.5 * size, y1: 5.2 * size, z0: -wide, z1: wide });
}

/** A round umbrella over a vendor. */
export function umbrella(p: Place, colors: readonly [string, string], height = 2.6): void {
  const { put, blockRound } = p;
  blockRound(0, 0, 0.08, { as: 'pole' });
  rod(put, [0, 0, 0], [0, height + 0.35, 0], 0.04, '#8a5a2b', { view: false });
  for (let i = 0; i < 8; i++) {
    const wedge = new THREE.ConeGeometry(1.45, 0.62, 2, 1, true, (i * Math.PI) / 4, Math.PI / 4);
    put(wedge, colors[i % 2], 0, height + 0.1, 0, soft);
    put(
      new THREE.ConeGeometry(1.44, 0.6, 2, 1, true, (i * Math.PI) / 4, Math.PI / 4).scale(-1, 1, 1),
      '#b9a98c',
      0,
      height + 0.08,
      0,
      small,
    );
  }
}

/** A hand pump for water, on its wet concrete. */
export function pump(p: Place): void {
  const { put, block, many } = p;
  put(box(1.7, 0.12, 1.5), '#bdb3a2', 0, 0.06, 0, { of: 'concrete', view: false });
  put(tube(0.09, 0.11, 1.0, 8), '#2f7f5a', 0, 0.6, 0);
  put(tube(0.13, 0.13, 0.3, 8), '#2f7f5a', 0, 1.15, 0, small);
  rod(put, [0, 0.98, 0.1], [0, 0.86, 0.42], 0.05, '#2f7f5a', small);
  rod(put, [0, 1.28, 0], [0, 0.95, -0.8], 0.035, '#c9684a', small);
  many('basket', 0, 0.12, 0.5, { color: '#4f8fd0', size: 0.8 });
  block(0, 0, 0.6, 0.6);
}

/** A cat on a wall, watching. Faces +z. */
export function cat(p: Place, color = '#e39a4a'): void {
  const { put } = p;
  put(ball(0.17, 9, 7), color, 0, 0.17, 0, { sz: 1.35, ...small });
  put(ball(0.14, 9, 7), color, 0, 0.38, 0.16, small);
  for (const s of [-1, 1]) {
    put(new THREE.ConeGeometry(0.05, 0.11, 4), color, s * 0.08, 0.52, 0.14, small);
    put(ball(0.025, 6, 5), '#26242d', s * 0.05, 0.41, 0.28, small);
  }
  put(bow(0.22, 0.05, 0.05, -0.3, 2.2, 8), color, 0, 0.12, -0.3, { ry: Math.PI / 2, ...small });
}
