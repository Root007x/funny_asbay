import { both, chain, cone, cut, ellipsoid, pair, sphere, union, type Sdf } from '../../sdf.ts';
import type { Character } from '../../bake.ts';
import { paint, score } from '../../mesher.ts';
import { addHair, capOfHair, headOf, tuft } from '../head.ts';
import { box, only } from '../Sculptor.ts';
import { belt, shoes, top, topBox, trousers } from '../wardrobe.ts';
import { finish, HEAD_FRONT } from './common.ts';

/** The hero of a film nobody is making. */
export function overconfident(): Character {
  const skin = '#b87440';
  const shape = union(
    0.12,
    ellipsoid([0, 1.735, -0.01], [0.345, 0.35, 0.335]),
    ellipsoid([0, 1.515, 0.05], [0.292, 0.2, 0.25]),
    pair(sphere([0.075, 1.4, 0.2], 0.082)),
    pair(sphere([0.2, 1.46, 0.1], 0.1)),
  );
  const head = headOf(
    {
      hips: 0.79,
      hipX: 0.1,
      chest: 1.14,
      shoulder: [0.315, 1.31],
      upperArm: 0.26,
      foreArm: 0.245,
      neck: 1.41,
      head: 1.5,
      headSize: 0.9,
      hand: 1.14,
      foot: 1.08,
    },
    {
      ...{ shape, skin, neck: 0.128, beard: 0.55, ear: { at: [0.36, 1.655, -0.02], r: [0.045, 0.095, 0.072] } },
      nose: union(0.03, cone([0, 1.72, 0.32], [0, 1.6, 0.41], 0.035, 0.045), pair(sphere([0.036, 1.592, 0.385], 0.03))),
      eye: { at: [0.142, 1.69, 0.272], r: [0.112, 0.112, 0.09], iris: '#5b3413', lid: 0.36, slope: -0.12 },
      brow: {
        color: '@hair',
        path: [
          [0.045, 1.812, 0.034],
          [0.14, 1.852, 0.037],
          [0.262, 1.812, 0.014],
        ],
      },
      mouth: { y: 1.482, kind: 'smirk', size: 1.12 },
    },
  );
  const { sculptor: s, on } = head;

  const sides = capOfHair(head, 0.026, [0, 1.93, 0.2], [0, 1, -1.1], [0.38, 1.63, 0.05]);
  const burns = pair(cone([0.33, 1.76, 0.12], [0.305, 1.585, 0.15], 0.036, 0.022));
  addHair(
    s,
    'pompadour',
    union(
      0.05,
      sides,
      burns,
      // It rolls forward and up over the forehead, and is swept back from there.
      chain(
        [
          [0.16, 2.05, 0.1],
          [0.12, 2.2, 0.27],
          [-0.03, 2.24, 0.3],
          [-0.17, 2.15, 0.24],
        ],
        [0.12, 0.135, 0.135, 0.1],
        0.06,
      ),
      chain(
        [
          [0.02, 2.2, 0.16],
          [0.02, 2.22, -0.02],
          [0, 2.1, -0.24],
          [0, 1.94, -0.36],
        ],
        [0.16, 0.16, 0.13, 0.09],
        0.05,
      ),
      tuft([-0.1, 2.24, 0.34], [-0.21, 2.14, 0.4], [-0.16, 2.03, 0.4], 0.052, 0.014),
    ),
    '@hair',
  );
  addHair(
    s,
    'slick',
    union(
      0.02,
      sides,
      burns,
      ...[-0.2, -0.1, 0, 0.1, 0.2].map((x) =>
        chain(
          [
            [x, 2.03 - Math.abs(x) * 0.25, 0.2],
            [x * 1.15, 2.14 - Math.abs(x) * 0.35, 0.0],
            [x * 1.05, 2.0 - Math.abs(x) * 0.2, -0.27],
            [x * 0.7, 1.76, -0.36],
          ],
          [0.05, 0.062, 0.06, 0.05],
        ),
      ),
    ),
    '@hair',
  );

  const trunk = union(
    0.1,
    ellipsoid([0, 1.17, 0.02], [0.295, 0.2, 0.195]),
    ellipsoid([0, 0.93, 0], [0.19, 0.27, 0.145]),
    pair(sphere([0.25, 1.26, 0], 0.115)),
    pair(ellipsoid([0.11, 1.19, 0.13], [0.12, 0.1, 0.08])),
  );
  const neck = ellipsoid([0, 1.44, 0.07], [0.15, 0.17, 0.17]);
  const tee = top(s, { trunk, sleeve: { end: 0.06, r: [0.1, 0.1] }, hem: 0.82, neck, loose: 0.004 });
  s.add(
    'tee',
    both(
      0.01,
      tee.cloth,
      (x, _y, z) => Math.abs(x) - 0.2 - (z < 0 ? 1 : 0),
      (_x, _y, z) => -0.02 - z,
    ),
    topBox(s, 0.82, 0.06),
    0.027,
    '@tee',
    s.shirt,
  );
  const long = { end: 0.43, r: [0.118, 0.083], open: false } as const;
  const jacket = top(s, {
    trunk: union(0.08, trunk, ellipsoid([0, 0.86, 0], [0.225, 0.2, 0.18])),
    sleeve: long,
    hem: 0.72,
    neck: ellipsoid([0, 1.43, 0.05], [0.14, 0.13, 0.16]),
    loose: 0.032,
  });
  // Open in front, wider toward the hem.
  const opening: Sdf = (x, y, z) => Math.max(Math.abs(x) - 0.085 - Math.abs(y - 1.0) * 0.18, 0.02 - z);
  s.shade(jacket.solid);
  s.add('jacket', cut(0.012, jacket.cloth, opening), topBox(s, 0.72, 0.43), 0.0255, '@jacket', s.shirt, {
    keep: 0.26,
    colors: (m) => {
      const lapel: Sdf = (x, y) => Math.abs(x) - 0.085 - Math.abs(y - 1.0) * 0.18 - (y - 1.0) * 0.4;
      score(m, (_x, y) => y, 1.0);
      paint(m, '@lapel', lapel, -1, 0, (x, y, z) => z > 0 && y > 1.0 && s.alongArm(x, y) < 0.06);
      paint(m, '@lapel', (x, y) => Math.min(s.alongArm(x, y) - 0.392, (s.overArm(x, y) + 0.13) * 3), 0);
    },
  });
  s.arms(skin, [0.07, 0.06, 0.066, 0.05], 0.38);

  const legs = trousers(s, {
    waist: 0.86,
    hem: 0.12,
    hips: [0.19, 0.155],
    r: [0.108, 0.082, 0.072],
    color: '@trousers',
  });
  belt(s, legs, 0.835, '#1c1c22', '#ffd23c');
  shoes(s, { color: '@shoes', sole: '#2a1a14', point: 0.06, shaft: 0.15, thick: 0.034 });

  const lens =
    (x: number): Sdf =>
    (px, py, pz) => {
      const q = Math.hypot((px - x) / 1.18, (py - 1.695 + Math.abs(px - x) * 0.08) / 0.92) - 0.118;
      return Math.max(q * 0.9, Math.abs(pz - 0.392 + Math.abs(px) * 0.28 - 0.03) - 0.012);
    };
  const frame = union(
    0.01,
    lens(0.145),
    lens(-0.145),
    chain(
      [
        [-0.05, 1.735, 0.4],
        [0.05, 1.735, 0.4],
      ],
      [0.014, 0.014],
    ),
    pair(cone([0.26, 1.735, 0.335], [0.36, 1.71, 0.0], 0.014, 0.014)),
  );
  s.addHead('sunglasses', frame, HEAD_FRONT, 0.0165, '@glasses', only('head'), {
    ...{ piece: 'sunglasses', keep: 0.3, bright: true, outline: () => 0.4 },
    colors: (m) => {
      for (const x0 of [-0.145, 0.145])
        for (const [from, to] of [
          [-0.05, -0.022],
          [0.0, 0.012],
        ])
          paint(
            m,
            '#8fd8ff',
            (x, y) => (x - x0) * 0.9 - (y - 1.695),
            from,
            to,
            (x, y, z) => z > 0.28 && Math.hypot(x - x0, y - 1.695) < 0.085,
          );
    },
  });
  // Thick, and surely real gold.
  const links = Array.from({ length: 15 }, (_, i) => {
    const k = (i / 14) * 2 - 1;
    const x = Math.sin(k * 1.45) * 0.135;
    const y = 1.33 - Math.cos(k * 1.45) * 0.135;
    let z = 0.6;
    for (let n = 0; n < 50; n++) z -= Math.max(tee.solid(x, y, z), 0) * 0.8;
    return sphere([x, y, z + 0.008], 0.0185);
  });
  s.add('chain', union(0.004, ...links), box([-0.18, 0.18], [1.14, 1.36], [-0.02, 0.3]), 0.0125, '#ffcf33', s.shirt, {
    piece: 'chain',
    keep: 0.35,
    outline: () => 0.35,
    bright: true,
  });
  const [mx, my, mz] = on(0, 1.548, 0.004);
  s.addHead(
    'moustache',
    pair(
      chain(
        [
          [mx + 0.008, my, mz],
          [0.07, my + 0.004, mz - 0.03],
          [0.125, my - 0.03, mz - 0.085],
        ],
        [0.02, 0.022, 0.008],
        0.01,
      ),
    ),
    HEAD_FRONT,
    0.0145,
    '@hair',
    only('head'),
    { piece: 'moustache', keep: 0.35, outline: () => 0.4 },
  );
  return finish('overconfident', 'HeroBhai', s, {
    jacket: '#e0218a',
    lapel: '#8f1260',
    tee: '#ffffff',
    trousers: '#262a45',
    shoes: '#e9d8b4',
    hair: '#17111c',
    glasses: '#16161c',
  });
}
