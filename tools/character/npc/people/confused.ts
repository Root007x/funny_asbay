import { below, both, chain, ellipsoid, grow, pair, shell, sphere, union, type Sdf } from '../../sdf.ts';
import type { Character } from '../../bake.ts';
import { paint } from '../../mesher.ts';
import { addHair, capOfHair, headOf, tuft } from '../head.ts';
import { box, only } from '../Sculptor.ts';
import { shoes, socks, top, topBox, trousers } from '../wardrobe.ts';
import { finish } from './common.ts';

/** Which way was it?. */
export function confused(): Character {
  const skin = '#c0804a';
  const shape = union(
    0.16,
    ellipsoid([0, 1.775, -0.01], [0.42, 0.385, 0.39]),
    ellipsoid([0, 1.525, 0.055], [0.265, 0.18, 0.245]),
    pair(sphere([0.2, 1.545, 0.185], 0.125)),
  );
  const head = headOf(
    {
      hips: 0.5,
      hipX: 0.1,
      chest: 0.77,
      shoulder: [0.2, 0.9],
      upperArm: 0.17,
      foreArm: 0.165,
      neck: 0.965,
      head: 1.01,
      headSize: 1.22,
      hand: 0.94,
      foot: 0.95,
    },
    {
      ...{ shape, skin, neck: 0.082, blush: 1.2, ear: { at: [0.435, 1.65, -0.02], r: [0.055, 0.1, 0.082] } },
      nose: union(0.02, sphere([0, 1.605, 0.415], 0.055)),
      eye: { at: [0.158, 1.715, 0.325], r: [0.137, 0.148, 0.1], right: 0.74, pupil: 0.82, iris: '#3b2a55' },
      brow: {
        color: '@hair',
        path: [
          [0.06, 1.925, 0.022],
          [0.16, 1.965, 0.026],
          [0.275, 1.92, 0.013],
        ],
      },
      mouth: { y: 1.462, kind: 'buck' },
    },
  );
  const { sculptor: s } = head;

  // What is left to see below a cap.
  addHair(s, 'short', capOfHair(head, 0.03, [0, 2.0, 0.2], [0, 1, -1.15], [0.46, 1.65, 0.03]), '@hair');
  // A lock in the shape of the question.
  const lock = chain(
    [
      [0.0, 2.1, -0.02],
      [0.02, 2.26, -0.03],
      [0.12, 2.33, -0.02],
      [0.15, 2.45, 0],
      [0.05, 2.54, 0],
      [-0.06, 2.49, 0],
      [-0.075, 2.42, 0],
    ],
    [0.055, 0.042, 0.04, 0.04, 0.038, 0.032, 0.016],
    0.02,
  );
  addHair(
    s,
    'question',
    union(
      0.03,
      capOfHair(head, 0.03, [0, 2.0, 0.2], [0, 1, -1.15], [0.46, 1.65, 0.03]),
      ...[-0.27, -0.14, 0, 0.14, 0.27].map((x, i) =>
        tuft(
          [x * 0.9, 2.08 - Math.abs(x) * 0.35, 0.22],
          [x * 1.1, 2.02 - Math.abs(x) * 0.4, 0.37 - Math.abs(x) * 0.3],
          [x * 1.15 + 0.02, 1.93 - (i % 2) * 0.03 - Math.abs(x) * 0.25, 0.4 - Math.abs(x) * 0.35],
          0.07,
          0.014,
        ),
      ),
      lock,
    ),
    '@hair',
  );
  const curls = Array.from({ length: 34 }, (_, i) => {
    // Spread evenly over the ball by the golden angle.
    const y = 1 - (i / 33) * 1.25;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996;
    return [Math.cos(a) * r, y, Math.sin(a) * r] as const;
  })
    .filter(([, y, z]) => z < 0.75 - Math.max(0, 0.35 - y) * 1.6)
    .map(([x, y, z]) => sphere([x * 0.41, 1.82 + y * 0.39, z * 0.38 - 0.02], 0.115));
  addHair(
    s,
    'curls',
    union(0.02, capOfHair(head, 0.04, [0, 1.99, 0.2], [0, 1, -1.15], [0.47, 1.62, 0.03]), ...curls),
    '@hair',
    { cell: 0.04, keep: 0.24 },
  );

  const trunk = union(
    0.09,
    ellipsoid([0, 0.7, 0.02], [0.215, 0.235, 0.18]),
    ellipsoid([0, 0.83, 0], [0.19, 0.12, 0.145]),
    pair(sphere([0.155, 0.865, 0], 0.08)),
  );
  const wide = { end: 0.165, r: [0.092, 0.118] } as const;
  const tee = top(s, {
    trunk,
    sleeve: wide,
    hem: 0.52,
    neck: ellipsoid([0, 1.0, 0.03], [0.1, 0.1, 0.12]),
    loose: 0.018,
  });
  s.shade(tee.solid);
  s.add('tee', tee.cloth, topBox(s, 0.52, 0.165), 0.0235, '@tee', s.shirt, {
    keep: 0.26,
    colors: (m) => {
      const front = (x: number, y: number) => s.alongArm(x, y) < 0.02 || s.overArm(x, y) < -0.11;
      for (const at of [0.57, 0.66, 0.75]) paint(m, '@stripe', (_x, y) => y, at, at + 0.045, front);
      paint(m, '@stripe', (x, y) => Math.min(s.alongArm(x, y) - 0.128, (s.overArm(x, y) + 0.13) * 3), 0);
    },
  });
  s.arms(skin, [0.052, 0.045, 0.05, 0.038], 0.09);
  trousers(s, { waist: 0.58, hem: 0.27, hips: [0.19, 0.165], r: [0.105, 0.1, 0.112], color: '@shorts', cell: 0.024 });
  const leg = s.legShape([0.07, 0.056, 0.058, 0.043]);
  s.shade((x, y, z) => leg(Math.abs(x), y, z));
  s.twice(
    'leg',
    both(
      0.01,
      leg,
      (_x, y) => y - 0.36,
      (_x, y) => 0.12 - y,
    ),
    box([0.02, 0.19], [0.1, 0.38], [-0.11, 0.11]),
    0.022,
    skin,
    s.leg,
    { keep: 0.25 },
  );
  // Two pairs, one of each.
  socks(s, leg, 0.21, (side) => (side === 'L' ? '#ff5a4d' : '#57c84d'), '#ffffff');
  shoes(s, { color: '@shoes', sole: '#ffffff', shaft: 0.13, thick: 0.036, laces: '#ffffff' });

  // The peak looks back, like its owner.
  const crown = both(0.015, grow(shape, 0.075), below([0, 1.93, 0], [0, -1, 0.12]));
  const button = sphere([0, 2.24, -0.01], 0.035);
  const peak = both(
    0.012,
    (x, y, z) => Math.abs(y - 1.93 - (z + 0.4) * 0.2 + x * x * 0.5) - 0.03,
    (x, _y, z) => Math.hypot(x * 1.02, z + 0.42) - 0.31,
    (_x, _y, z) => z + 0.32,
  );
  s.addHead(
    'cap',
    union(0.012, crown, button, peak),
    box([-0.58, 0.58], [1.74, 2.34], [-0.8, 0.52]),
    0.029,
    '@cap',
    only('head'),
    {
      ...{ piece: 'cap', keep: 0.24 },
      colors: (m) => {
        paint(
          m,
          '#ffffff',
          (_x, y, z) => y - 1.93 - z * 0.12,
          -1,
          0.034,
          (_x, _y, z) => z > -0.4,
        );
        paint(m, '#ffffff', (_x, y) => y, 2.237);
      },
    },
  );
  const slab: Sdf = (x, y, z) => {
    const q = [Math.abs(x) - 0.135, Math.abs(y - 0.74) - 0.15, Math.abs(z + 0.265) - 0.05];
    return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - 0.04;
  };
  const pocket = ellipsoid([0, 0.675, -0.352], [0.105, 0.075, 0.035]);
  const straps = pair(
    both(
      0.008,
      shell(tee.solid, 0, 0.056),
      (x) => Math.abs(x - 0.125) - 0.026,
      (_x, y) => 0.68 - y,
    ),
  );
  s.add(
    'backpack',
    union(0.012, slab, pocket, straps),
    box([-0.24, 0.24], [0.5, 1.0], [-0.42, 0.26]),
    0.0235,
    '@backpack',
    (x, y, z) => (z < -0.18 ? { chest: 1 } : s.shirt(x * 0.7, y)),
    {
      ...{ piece: 'backpack', keep: 0.24, outline: () => 0.8 },
      colors: (m) => {
        paint(
          m,
          '#ffd23c',
          (_x, y) => y,
          0.778,
          0.796,
          (_x, _y, z) => z < -0.2,
        );
      },
    },
  );
  return finish('confused', 'VyablaBhai', s, {
    tee: '#ff8a1f',
    stripe: '#fff1cf',
    shorts: '#4a6fb0',
    shoes: '#d8304a',
    hair: '#3a2118',
    cap: '#19a39a',
    backpack: '#7a48c0',
  });
}
