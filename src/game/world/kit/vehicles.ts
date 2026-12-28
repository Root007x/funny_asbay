import * as THREE from 'three';
import { ball, tube } from '../../characters/shapes';
import type { SignLook } from '../signPainter';
import type { Place } from '../StreetBuilder';
import { bow, box, profile, rbox, rod } from './shapes';

/**
 * Parked vehicles. Each stands with its middle at the place's origin, its nose toward +x and its wheels on the ground,
 * and brings its own wall to bump into.
 */
type Put = Place['put'];

const TYRE = '#26242d';
const CHROME = '#d5d8e2';
const GLASS = '#2f4a63';

/** A wheel with spokes, in the plane of the vehicle's length. */
function spoked(put: Put, x: number, z: number, r: number, thick = 0.055, spokes = 8): void {
  put(new THREE.TorusGeometry(r - thick, thick, 6, 20), TYRE, x, r, z);
  put(new THREE.TorusGeometry(r - thick * 2.2, 0.018, 4, 20), CHROME, x, r, z, { small: true });
  put(tube(0.05, 0.05, 0.12, 8), CHROME, x, r, z, { rx: Math.PI / 2, small: true });
  for (let i = 0; i < spokes / 2; i++)
    put(box((r - thick) * 2, 0.014, 0.014), CHROME, x, r, z, { rz: (i * 2 * Math.PI) / spokes, small: true });
}

/** A wheel of steel with a hub and bolts. */
function solid(put: Put, x: number, z: number, r: number, wide: number): void {
  const flat = { rx: Math.PI / 2 };
  const out = Math.sign(z) || 1;
  put(tube(r, r, wide, 18), TYRE, x, r, z, flat);
  put(tube(r * 0.62, r * 0.62, 0.03, 14), CHROME, x, r, z + (out * wide) / 2, { ...flat, small: true });
  put(tube(r * 0.4, r * 0.46, 0.05, 12), '#8f95a3', x, r, z + (out * wide) / 2 + out * 0.02, { ...flat, small: true });
  put(tube(r * 0.14, r * 0.14, 0.1, 8), '#e2283c', x, r, z + (out * wide) / 2 + out * 0.03, { ...flat, small: true });
}

export interface BusPaint {
  len: number;
  color: string;
  roof: string;
  /** The company, on both sides. */
  name: string;
  /** Good advice, over the windows. */
  words?: string;
  /** Where it goes, over the windscreen. */
  route?: string;
}

/** A town bus: dented, overpainted and loaded. */
export function bus(p: Place, { len, color, roof, name, words, route = 'হট্টগোলঘাট - ঘুরে ঘুরে' }: BusPaint): void {
  const { put, sign, block } = p;
  const small = { small: true } as const;
  const w = 2.7;
  const [front, back] = [len / 2, -len / 2];
  put(rbox(len, 2.45, w, 0.3), color, 0, 1.75, 0);
  put(rbox(len - 0.3, 0.26, w - 0.2, 0.12), roof, 0, 3.02, 0);
  put(rbox(len + 0.05, 0.2, w + 0.06, 0.06), '#ffd23c', 0, 1.62, 0);
  put(rbox(len + 0.04, 0.1, w + 0.05, 0.04), '#fff3d6', 0, 1.42, 0, { view: false });
  put(rbox(len + 0.12, 0.26, w + 0.1, 0.08), '#3b3947', 0, 0.6, 0, { view: false });
  put(box(len - 0.4, 0.3, w - 0.5), '#1f1d26', 0, 0.42, 0, { view: false });

  // Windows; the door is at the front on the left side, as traffic keeps left.
  const n = Math.floor((len - 1.9) / 1.05);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const x = back + 0.95 + i * 1.05;
      put(rbox(0.9, 0.78, 0.06, 0.05), GLASS, x, 2.28, s * (w / 2 + 0.01), { view: false });
      put(box(0.42, 0.7, 0.03), '#7fa3bd', x + 0.2, 2.28, s * (w / 2 + 0.045), small);
      put(box(0.94, 0.035, 0.05), CHROME, x, 2.12, s * (w / 2 + 0.06), small);
      put(box(0.94, 0.035, 0.05), CHROME, x, 2.26, s * (w / 2 + 0.06), small);
    }
  const door = front - 0.85;
  put(box(0.85, 1.95, 0.05), '#241f2b', door, 1.6, w / 2 + 0.02, { view: false });
  for (const x of [-0.36, 0.36])
    rod(put, [door + x, 0.9, w / 2 + 0.1], [door + x, 2.4, w / 2 + 0.1], 0.025, '#ffd23c', small);
  put(box(0.95, 0.08, 0.35), '#8f95a3', door, 0.52, w / 2 + 0.12, small);
  put(rbox(0.9, 0.78, 0.06, 0.05), GLASS, door, 2.28, -w / 2 - 0.01, { view: false });

  // The front: windscreen in two halves, grille, lamps, bumper, mirrors.
  for (const s of [-1, 1]) {
    put(rbox(0.06, 1.0, 1.12, 0.05), '#8fc3da', front + 0.01, 2.2, s * 0.6, { view: false });
    rod(put, [front + 0.06, 1.72, s * 0.35], [front + 0.06, 2.3, s * 0.65], 0.018, TYRE, small);
    put(tube(0.17, 0.17, 0.08, 14), '#fff2b0', front + 0.02, 1.12, s * 1.0, { rz: Math.PI / 2, small: true });
    put(tube(0.21, 0.21, 0.05, 14), CHROME, front + 0.01, 1.12, s * 1.0, { rz: Math.PI / 2, small: true });
    put(tube(0.08, 0.08, 0.06, 8), '#ff9d2e', front + 0.03, 1.42, s * 1.12, { rz: Math.PI / 2, small: true });
    rod(put, [front - 0.05, 2.5, s * 1.36], [front + 0.3, 2.35, s * 1.55], 0.025, TYRE, small);
    put(rbox(0.06, 0.42, 0.24, 0.03), TYRE, front + 0.32, 2.15, s * 1.56, small);
    put(rbox(0.05, 0.28, 0.24, 0.04), '#e2283c', back - 0.02, 1.15, s * 1.05, small);
    put(rbox(0.05, 0.14, 0.24, 0.04), '#ff9d2e', back - 0.02, 1.4, s * 1.05, small);
    for (const a of [-len * 0.3, len * 0.27]) {
      solid(put, a, s * (w / 2 - 0.12), 0.5, 0.34);
      put(bow(0.62, 0.09, 0.1, 0, Math.PI), '#3b3947', a, 0.5, s * (w / 2 + 0.02), { view: false });
    }
  }
  for (let i = 0; i < 5; i++) put(box(0.05, 0.05, 1.3), CHROME, front + 0.02, 0.92 + i * 0.1, 0, small);
  for (const s of [-1, 1]) put(rbox(0.16, 0.22, w + 0.1, 0.07), CHROME, s * (front + 0.08), 0.62, 0, { view: false });
  put(rbox(0.06, 0.72, w - 0.8, 0.05), GLASS, back - 0.01, 2.25, 0, { view: false });
  sign(
    { kind: 'board', words: route, bg: '#161420', edge: '#e2283c', ink: '#ffd23c' },
    front + 0.05,
    2.86,
    0,
    1.9,
    0.32,
    { ry: Math.PI / 2 },
  );

  // The rack, the ladder to it, and what people travel with.
  for (const s of [-1, 1]) {
    rod(put, [back + 0.5, 3.36, s * 1.05], [front - 1.4, 3.36, s * 1.05], 0.03, '#8f95a3', small);
    for (let x = back + 0.5; x < front - 1.3; x += 1.1)
      rod(put, [x, 3.1, s * 1.05], [x, 3.36, s * 1.05], 0.025, '#8f95a3', small);
    rod(put, [back - 0.09, 0.9, 0.55 + s * 0.17], [back - 0.09, 3.2, 0.55 + s * 0.17], 0.025, CHROME, small);
  }
  for (let y = 1.1; y < 3.1; y += 0.32) rod(put, [back - 0.09, y, 0.38], [back - 0.09, y, 0.72], 0.02, CHROME, small);
  ['#c8553d', '#4f7cac', '#e0a93b', '#8a5a2b'].forEach((c, i) => {
    const x = -len / 4 + i * 1.02;
    if (x < front - 1.8)
      put(rbox(0.86, 0.36 + (i % 2) * 0.16, 1.0, 0.12), c, x, 3.34 + (i % 2) * 0.08, ((i % 2) - 0.5) * 0.7, {
        view: false,
      });
  });

  for (const s of [-1, 1]) {
    const turn = s > 0 ? 0 : Math.PI;
    sign({ words: name, bg: roof }, -0.35, 1.1, s * (w / 2 + 0.09), len * 0.5, 0.58, { ry: turn });
    if (words)
      sign(
        { words, bg: '#7a1f4d', edge: '#ffd23c', ink: '#fff3c9', flowers: false },
        -0.4,
        2.84,
        s * (w / 2 + 0.03),
        len * 0.52,
        0.27,
        { ry: turn },
      );
  }
  block(0.1, 0, len + 0.35, w, { as: 'vehicle' });
}

export interface RickshawPaint {
  seat?: string;
  hood?: string;
  body?: string;
  /** Whether the hood is up. */
  covered?: boolean;
}

/** A cycle rickshaw: three spoked wheels, a painted box, tassels, and a hood that folds. */
export function rickshaw(
  p: Place,
  { seat = '#e2283c', hood = '#0b7f86', body = '#7b3fa0', covered = true }: RickshawPaint = {},
): void {
  const { put, sign, block } = p;
  const small = { small: true } as const;
  const [axle, wheel] = [-0.75, 0.56];
  const frame = '#1f9a5a';
  for (const s of [-1, 1]) {
    spoked(put, axle, s * 0.7, wheel);
    put(bow(0.68, 0.04, 0.2, 0.35, Math.PI - 0.1), '#ffd23c', axle, wheel, s * 0.7, { view: false });
    put(bow(0.69, 0.02, 0.06, 0.35, Math.PI - 0.1), '#e2283c', axle, wheel, s * 0.7 + s * 0.09, small);
  }
  spoked(put, 1.35, 0, wheel);
  put(bow(0.64, 0.03, 0.12, 0.5, Math.PI - 0.3), '#ffd23c', 1.35, wheel, 0, small);

  // Frame, saddle, pedals, handlebar with bell and tassels.
  rod(put, [0.98, 1.28, 0], [0.94, 1.44, 0], 0.028, CHROME, small);
  rod(put, [axle, wheel, 0], [0.2, 0.62, 0], 0.035, frame);
  rod(put, [0.2, 0.62, 0], [0.02, 1.22, 0], 0.035, frame, small);
  rod(put, [0.2, 0.62, 0], [0.98, 1.2, 0], 0.035, frame, small);
  rod(put, [0.05, 1.12, 0], [0.98, 1.24, 0], 0.035, frame, small);
  for (const s of [-1, 1]) {
    rod(put, [1.35, wheel, s * 0.08], [0.98, 1.3, s * 0.05], 0.028, CHROME, small);
    rod(put, [0.94, 1.42, 0], [0.78, 1.46, s * 0.36], 0.022, CHROME, small);
    put(rbox(0.18, 0.07, 0.07, 0.03), '#e2283c', 0.72, 1.45, s * 0.38, small);
    for (let i = 0; i < 3; i++)
      put(
        new THREE.ConeGeometry(0.035, 0.24, 5),
        ['#ff5a8a', '#ffd23c', '#35c4c9'][i],
        0.74 + i * 0.05,
        1.29,
        s * 0.38,
        small,
      );
    rod(put, [0.2, 0.62, 0], [0.2 + s * 0.14, 0.62 - s * 0.12, s * 0.12], 0.022, CHROME, small);
    put(box(0.18, 0.04, 0.12), TYRE, 0.2 + s * 0.14, 0.62 - s * 0.12, s * 0.16, small);
  }
  put(ball(0.06, 8, 6), CHROME, 0.9, 1.5, 0.12, small);
  put(rbox(0.36, 0.1, 0.24, 0.05), TYRE, 0.02, 1.28, 0, { view: false });

  // The box people sit in.
  put(
    profile(
      [
        [-1.32, 0.62],
        [-0.2, 0.62],
        [-0.2, 0.74],
        [-0.42, 0.95],
        [-1.1, 0.98],
        [-1.32, 1.5],
      ],
      1.16,
      0.03,
    ),
    body,
    0,
    0,
    0,
  );
  put(rbox(0.72, 0.2, 1.06, 0.09), seat, -0.72, 1.05, 0, { view: false });
  put(rbox(0.18, 0.62, 1.06, 0.08), seat, -1.12, 1.36, 0, { rz: 0.14, view: false });
  for (let i = -2; i <= 2; i++) put(box(0.02, 0.56, 0.03), '#ffd23c', -1.015, 1.38, i * 0.2, { rz: 0.14, small: true });
  put(box(0.5, 0.05, 1.05), '#8a5a2b', -0.12, 0.66, 0, { of: 'wood', view: false });
  const [from, to] = covered ? [0.32, 2.9] : [2.05, 3.0];
  put(bow(0.98, 0.05, 1.22, from, to, 9), hood, -0.72, 1.32, 0, { view: false });
  for (let i = 0; i <= 3; i++) {
    const a = from + ((to - from) * i) / 3;
    put(rbox(0.07, 0.07, 1.27, 0.03), '#ffd23c', -0.72 + Math.cos(a) * 0.98, 1.32 + Math.sin(a) * 0.98, 0, small);
  }
  sign(
    { words: '', bg: '#ffd23c', edge: '#e2283c', a: '#ff5a8a', b: '#0b7f86', pixels: 128 },
    -1.36,
    1.12,
    0,
    1.1,
    0.62,
    { ry: -Math.PI / 2 },
  );
  for (const s of [-1, 1])
    sign({ words: '', bg: body, edge: '#ffd23c' }, -0.76, 0.8, s * 0.6, 0.9, 0.26, { ry: s > 0 ? 0 : Math.PI });
  block(0.1, 0, 3.6, 1.6, { as: 'vehicle' });
}

/** The green three-wheeler that runs on gas, with a cage for its passengers. */
export function cng(p: Place, { words = 'মিটারে যাই না' }: { words?: string } = {}): void {
  const { put, sign, block } = p;
  const green = '#1f8f4a';
  const small = { small: true } as const;
  const side: [number, number][] = [
    [-1.28, 0.42],
    [0.72, 0.42],
    [1.22, 0.62],
    [1.26, 1.02],
    [0.98, 1.22],
    [-1.28, 1.22],
  ];
  put(profile(side, 1.42, 0.07), green, 0, 0, 0);
  // The cloth roof over a cabin that is mostly open.
  put(
    profile(
      [
        [-1.3, 1.95],
        [-1.22, 2.18],
        [-0.9, 2.28],
        [0.5, 2.26],
        [0.84, 2.1],
        [0.86, 2.0],
      ],
      1.46,
      0.06,
    ),
    '#176b39',
    0,
    0,
    0,
  );
  put(box(1.1, 0.8, 0.05), '#1a1c22', -0.72, 1.62, 0, { view: false });
  put(
    profile(
      [
        [-1.3, 1.15],
        [-1.12, 1.15],
        [-1.12, 2.0],
        [-1.3, 2.0],
      ],
      1.36,
      0.03,
    ),
    green,
    0,
    0,
    0,
    { view: false },
  );
  for (const s of [-1, 1]) {
    for (const [x, lean] of [
      [-0.12, 0],
      [1.0, -0.17],
    ])
      rod(put, [x, 1.16, s * 0.68], [x + lean, 2.05, s * 0.68], 0.04, green, { view: false });
    // The grille that keeps pickpockets out.
    for (let i = 0; i < 7; i++)
      rod(put, [-1.06 + i * 0.15, 1.18, s * 0.7], [-1.06 + i * 0.15, 2.0, s * 0.7], 0.014, CHROME, {
        small: true,
        sides: 4,
      });
    for (const y of [1.42, 1.74])
      rod(put, [-1.1, y, s * 0.7], [-0.14, y, s * 0.7], 0.014, CHROME, { small: true, sides: 4 });
    solid(put, -0.82, s * 0.62, 0.32, 0.18);
    put(ball(0.1, 8, 6), '#ff9d2e', 1.18, 1.0, s * 0.5, small);
    put(box(0.05, 0.16, 0.12), '#e2283c', -1.36, 0.8, s * 0.55, small);
    rod(put, [0.92, 1.3, s * 0.7], [1.0, 1.52, s * 0.88], 0.018, TYRE, small);
    put(rbox(0.04, 0.2, 0.14, 0.02), TYRE, 1.0, 1.58, s * 0.9, small);
  }
  solid(put, 1.02, 0, 0.3, 0.16);
  put(bow(0.4, 0.06, 0.3, 0.1, Math.PI - 0.1), green, 1.02, 0.32, 0, { view: false });
  put(
    profile(
      [
        [0.98, 1.2],
        [1.03, 1.2],
        [0.86, 2.02],
        [0.81, 2.02],
      ],
      1.24,
      0.01,
    ),
    '#9fd0e2',
    0,
    0,
    0,
    { view: false },
  );
  put(tube(0.13, 0.13, 0.1, 12), '#fff2b0', 1.3, 0.86, 0, { rz: Math.PI / 2, small: true });
  put(tube(0.16, 0.16, 0.06, 12), CHROME, 1.27, 0.86, 0, { rz: Math.PI / 2, small: true });
  put(rbox(0.5, 0.2, 1.2, 0.08), '#5a3a2a', -0.72, 1.18, 0, { view: false });
  put(rbox(0.4, 0.18, 0.7, 0.08), '#5a3a2a', 0.2, 1.2, 0, { view: false });
  sign({ kind: 'board', words, bg: '#ffd23c', edge: '#e2283c', ink: '#ffffff' }, -1.38, 1.0, 0, 1.0, 0.3, {
    ry: -Math.PI / 2,
  });
  sign({ kind: 'board', words: 'সিএনজি', bg: '#0f5c34', edge: '#ffd23c' }, 0.35, 0.82, 0.8, 0.8, 0.26);
  sign({ kind: 'board', words: 'সিএনজি', bg: '#0f5c34', edge: '#ffd23c' }, 0.35, 0.82, -0.8, 0.8, 0.26, {
    ry: Math.PI,
  });
  block(0, 0, 2.8, 1.85, { as: 'vehicle' });
}

export function motorcycle(p: Place, { color = '#c4202f' }: { color?: string } = {}): void {
  const { put, block } = p;
  const small = { small: true } as const;
  for (const x of [-0.68, 0.72]) {
    spoked(put, x, 0, 0.4, 0.08, 6);
    put(bow(0.48, 0.03, 0.16, x > 0 ? 0.7 : 0.4, Math.PI - (x > 0 ? 0.3 : 0.2)), color, x, 0.4, 0, small);
  }
  put(rbox(0.5, 0.36, 0.3, 0.08), '#8f95a3', -0.02, 0.46, 0, { view: false });
  for (let i = 0; i < 4; i++) put(box(0.3, 0.02, 0.34), '#5a5f6b', 0.06, 0.52 + i * 0.05, 0, small);
  put(
    profile(
      [
        [-0.02, 0.82],
        [0.5, 0.86],
        [0.46, 1.1],
        [0.2, 1.17],
        [-0.06, 1.0],
      ],
      0.36,
      0.08,
    ),
    color,
    0,
    0,
    0,
  );
  put(
    profile(
      [
        [-0.98, 0.94],
        [-0.06, 0.88],
        [-0.04, 0.98],
        [-0.5, 1.04],
        [-1.0, 1.08],
      ],
      0.3,
      0.04,
    ),
    '#1b1a21',
    0,
    0,
    0,
  );
  put(
    profile(
      [
        [-1.0, 0.82],
        [-0.2, 0.62],
        [-0.1, 0.86],
        [-1.0, 0.98],
      ],
      0.22,
      0.04,
    ),
    color,
    0,
    0,
    0,
    { view: false },
  );
  for (const s of [-1, 1]) {
    rod(put, [0.72, 0.4, s * 0.1], [0.46, 1.16, s * 0.1], 0.03, CHROME, small);
    rod(put, [0.44, 1.2, 0], [0.3, 1.28, s * 0.4], 0.022, TYRE, small);
    rod(put, [0.36, 1.26, s * 0.3], [0.34, 1.5, s * 0.36], 0.012, CHROME, small);
    put(ball(0.075, 8, 6), TYRE, 0.34, 1.52, s * 0.37, { sx: 0.4, small: true });
    put(ball(0.05, 6, 5), '#ff9d2e', 0.58, 1.05, s * 0.2, small);
  }
  put(tube(0.13, 0.1, 0.14, 12), '#fff2b0', 0.63, 1.1, 0, { rz: -Math.PI / 2, small: true });
  put(tube(0.06, 0.05, 0.8, 8), CHROME, -0.45, 0.4, 0.2, { rz: Math.PI / 2 - 0.12, small: true });
  put(box(0.05, 0.12, 0.16), '#e2283c', -1.02, 0.9, 0, small);
  rod(put, [-0.1, 0.35, 0.12], [-0.16, 0.02, 0.32], 0.02, TYRE, small);
  block(0, 0, 2.25, 0.75, { as: 'vehicle' });
}

export function bicycle(p: Place, { color = '#26547c' }: { color?: string } = {}): void {
  const { put, block } = p;
  const small = { small: true, sides: 5 } as const;
  for (const x of [-0.6, 0.62]) spoked(put, x, 0, 0.42, 0.03, 8);
  const [crank, saddle, head, rear, fore] = [
    [-0.06, 0.42, 0],
    [-0.24, 0.98, 0],
    [0.44, 1.02, 0],
    [-0.6, 0.42, 0],
    [0.62, 0.42, 0],
  ] as const;
  for (const [a, b] of [
    [crank, saddle],
    [crank, head],
    [saddle, head],
    [rear, crank],
    [rear, saddle],
    [head, fore],
  ] as const)
    rod(put, a, b, 0.025, color, small);
  rod(put, [0.44, 1.02, 0], [0.42, 1.18, 0], 0.02, CHROME, small);
  rod(put, [0.36, 1.18, -0.28], [0.36, 1.18, 0.28], 0.018, CHROME, small);
  put(rbox(0.28, 0.07, 0.17, 0.03), '#3b2418', -0.26, 1.04, 0, { small: true });
  put(box(0.42, 0.03, 0.2), '#8f95a3', -0.62, 0.92, 0, { small: true });
  put(new THREE.TorusGeometry(0.1, 0.015, 4, 12), CHROME, -0.06, 0.42, 0.05, { small: true });
  block(0, 0, 2.05, 0.5, { as: 'vehicle' });
}

export interface VanPaint {
  cab: string;
  cargo: string;
  words: SignLook;
}

/** A small delivery van: a snub cab and a box behind it. */
export function van(p: Place, { cab, cargo, words }: VanPaint): void {
  const { put, sign, block } = p;
  const small = { small: true } as const;
  put(
    profile(
      [
        [0.62, 0.55],
        [2.0, 0.55],
        [2.05, 1.15],
        [1.82, 1.35],
        [1.5, 2.1],
        [0.62, 2.14],
      ],
      1.66,
      0.08,
    ),
    cab,
    0,
    0,
    0,
  );
  put(rbox(2.6, 1.75, 1.8, 0.08), cargo, -0.74, 1.6, 0);
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) put(box(0.05, 1.6, 0.04), '#ffffff', -1.9 + i * 0.46, 1.6, s * 0.91, small);
  put(box(3.9, 0.2, 1.3), '#26242d', 0, 0.5, 0, { view: false });
  put(
    profile(
      [
        [1.81, 1.38],
        [1.85, 1.38],
        [1.57, 2.02],
        [1.53, 2.02],
      ],
      1.4,
      0.01,
    ),
    '#9fd0e2',
    0,
    0,
    0,
    { view: false },
  );
  for (const s of [-1, 1]) {
    put(
      profile(
        [
          [0.86, 1.32],
          [1.66, 1.32],
          [1.42, 1.94],
          [0.86, 1.94],
        ],
        0.03,
        0,
      ),
      GLASS,
      0,
      0,
      s * 0.835,
      { view: false },
    );
    put(box(0.14, 0.04, 0.03), CHROME, 0.95, 1.16, s * 0.86, small);
    put(rbox(0.06, 0.2, 0.3, 0.04), '#fff2b0', 2.09, 0.92, s * 0.58, small);
    put(box(0.05, 0.2, 0.14), '#e2283c', -2.06, 0.86, s * 0.78, small);
    rod(put, [1.72, 1.5, s * 0.82], [1.8, 1.6, s * 1.04], 0.02, TYRE, small);
    put(rbox(0.05, 0.26, 0.16, 0.02), TYRE, 1.8, 1.62, s * 1.06, small);
    for (const x of [-1.3, 1.28]) solid(put, x, s * 0.74, 0.38, 0.24);
    sign(words, -0.74, 1.72, s * 0.945, 2.3, 0.95, { ry: s > 0 ? 0 : Math.PI });
  }
  put(rbox(0.1, 0.2, 1.7, 0.05), '#3b3947', 2.1, 0.58, 0, small);
  put(box(0.03, 1.6, 0.04), '#3b3947', -2.06, 1.6, 0, small);
  block(0, 0, 4.3, 1.9, { as: 'vehicle' });
}

/** A flat cart with three wheels, pedalled: the lorry of the lanes. What it carries is up to the caller. */
export function flatVan(p: Place): void {
  const { put, block } = p;
  const small = { small: true } as const;
  for (const s of [-1, 1]) spoked(put, -0.6, s * 0.66, 0.48);
  spoked(put, 1.4, 0, 0.48);
  put(box(1.9, 0.08, 1.25), '#a5642a', -0.6, 0.98, 0, { of: 'wood' });
  for (const s of [-1, 1]) put(box(1.9, 0.12, 0.07), '#7d4a1e', -0.6, 1.06, s * 0.6, { of: 'wood', view: false });
  for (const x of [-1.3, 0.1]) put(box(0.08, 0.3, 1.1), '#7d4a1e', x, 0.8, 0, small);
  rod(put, [-0.6, 0.48, 0], [0.5, 0.6, 0], 0.03, '#26547c', small);
  rod(put, [0.5, 0.6, 0], [0.38, 1.1, 0], 0.03, '#26547c', small);
  rod(put, [0.4, 1.02, 0], [1.1, 1.12, 0], 0.03, '#26547c', small);
  rod(put, [1.4, 0.48, 0], [1.08, 1.28, 0], 0.03, CHROME, small);
  rod(put, [1.0, 1.3, -0.32], [1.0, 1.3, 0.32], 0.02, CHROME, small);
  put(rbox(0.3, 0.08, 0.2, 0.04), TYRE, 0.36, 1.14, 0, small);
  block(0.15, 0, 3.45, 1.45, { as: 'vehicle' });
}
