import {
  below,
  both,
  chain,
  cone,
  cut,
  ellipsoid,
  grow,
  pair,
  shell,
  smoothstep,
  sphere,
  union,
  type Sdf,
  type Vec,
} from '../../sdf.ts';
import type { Character } from '../../bake.ts';
import { paint } from '../../mesher.ts';
import { addHair, capOfHair, depthAt, headOf, tuft } from '../head.ts';
import { box, only } from '../Sculptor.ts';
import { shoes, socks, trousers } from '../wardrobe.ts';
import { finish, HEAD_FRONT } from './common.ts';

/** Gone already. */
export function runner(): Character {
  const skin = '#8f5630';
  const shape = union(
    0.13,
    ellipsoid([0, 1.735, -0.01], [0.325, 0.345, 0.335]),
    ellipsoid([0, 1.51, 0.05], [0.25, 0.195, 0.24]),
    pair(sphere([0.17, 1.56, 0.17], 0.105)),
    sphere([0, 1.385, 0.185], 0.082),
  );
  const head = headOf(
    {
      hips: 0.96,
      hipX: 0.1,
      chest: 1.29,
      shoulder: [0.258, 1.45],
      upperArm: 0.265,
      foreArm: 0.25,
      neck: 1.53,
      head: 1.62,
      headSize: 0.86,
      hand: 1.02,
      foot: 1.13,
    },
    {
      ...{ shape, skin, neck: 0.105, ear: { at: [0.34, 1.645, -0.02], r: [0.042, 0.09, 0.07] } },
      nose: union(
        0.03,
        ellipsoid([0, 1.605, 0.385], [0.052, 0.05, 0.055]),
        pair(sphere([0.036, 1.592, 0.36], 0.03)),
        cone([0, 1.61, 0.36], [0, 1.71, 0.31], 0.03, 0.02),
      ),
      eye: { at: [0.138, 1.695, 0.27], r: [0.115, 0.122, 0.092], iris: '#6b3b10', lid: 0.14, slope: -0.4 },
      brow: {
        color: '@hair',
        path: [
          [0.045, 1.818, 0.03],
          [0.135, 1.866, 0.031],
          [0.255, 1.878, 0.011],
        ],
      },
      mouth: { y: 1.472, kind: 'grin', size: 1.08 },
    },
  );
  const { sculptor: s } = head;

  const fade = capOfHair(head, 0.016, [0, 1.925, 0.2], [0, 1, -1.2], [0.37, 1.62, 0.05]);
  addHair(
    s,
    'swept',
    union(
      0.03,
      fade,
      // The wind is always in front.
      ...(
        [
          [0, 2.06, 0.2, 0.16],
          [0.13, 2.02, 0.17, 0.12],
          [-0.13, 2.02, 0.17, 0.12],
          [0.06, 2.07, 0.02, 0.15],
          [-0.07, 2.07, 0.02, 0.15],
          [0.19, 1.98, 0, 0.1],
          [-0.19, 1.98, 0, 0.1],
          [0, 2.04, -0.16, 0.12],
          [0.13, 1.98, -0.17, 0.08],
          [-0.13, 1.98, -0.17, 0.08],
        ] as const
      ).map(([x, y, z, up]) =>
        tuft([x, y, z], [x * 1.15, y + up * 0.75, z - 0.12], [x * 1.3, y + up * 1.15, z - 0.34], 0.088),
      ),
    ),
    '@hair',
  );
  addHair(s, 'crop', union(0.02, fade, both(0.02, grow(shape, 0.062), below([0, 1.985, 0.2], [0, -1, 0.35]))), '@hair');

  const trunk = union(
    0.09,
    ellipsoid([0, 1.31, 0.01], [0.245, 0.19, 0.165]),
    ellipsoid([0, 1.1, 0], [0.165, 0.25, 0.125]),
    pair(sphere([0.215, 1.41, 0], 0.09)),
    pair(ellipsoid([0.1, 1.33, 0.11], [0.105, 0.085, 0.06])),
  );
  s.shade(trunk);
  const bodyBox = box([-0.4, 0.4], [0.86, 1.62], [-0.26, 0.3]);
  const singlet = cut(
    0.014,
    both(0.02, grow(union(0.06, trunk, ellipsoid([0, 0.98, 0], [0.175, 0.14, 0.14])), 0.016), (_x, y) => 0.92 - y),
    pair(ellipsoid([0.325, 1.46, 0], [0.13, 0.19, 0.24])),
    ellipsoid([0, 1.57, 0.06], [0.125, 0.14, 0.19]),
  );
  const under: Sdf = (x, y, z) => trunk(x, y, z) + 0.022 * smoothstep(0.012, -0.012, singlet(x, y, z));
  s.add(
    'body',
    both(0.02, under, (_x, y) => 1.2 - y),
    bodyBox,
    0.03,
    skin,
    s.shirt,
  );
  // A race number: the Bengali seven, drawn as strokes.
  const seven: Sdf = (x, y) => {
    const ring = Math.abs(Math.hypot(x + 0.012, y - 1.262) - 0.026) - 0.0085;
    const stem = cone([0.018, 1.288, 0], [0.034, 1.185, 0], 0.0088)(x, y, 0);
    return Math.min(ring, stem);
  };
  s.add('singlet', singlet, bodyBox, 0.0235, '@singlet', s.shirt, {
    keep: 0.28,
    colors: (m) => {
      const sash: Sdf = (x, y) => y - 1.12 - x * 0.5;
      paint(m, '@sash', sash, -0.11, -0.055);
    },
  });
  const bib: Sdf = (x, y, z) =>
    Math.max(
      Math.abs(singlet(x, y, z)) - 0.012,
      Math.hypot(Math.max(Math.abs(x) - 0.072, 0), Math.max(Math.abs(y - 1.235) - 0.06, 0)) - 0.014,
      -z,
    );
  s.add('bib', bib, box([-0.1, 0.1], [1.14, 1.33], [0.02, 0.32]), 0.0095, '#ffffff', s.shirt, {
    ...{ keep: 0.55, outline: () => 0.2 },
    colors: (m) => paint(m, '#16161c', (x, y) => seven(x, y, 0), -1, 0),
  });
  s.arms(skin, [0.066, 0.054, 0.06, 0.041]);
  s.twice(
    'wristband',
    (x, y, z) => {
      const at = s.alongArm(x, y) - s.build.upperArm - s.build.foreArm + 0.05;
      return Math.max(Math.hypot(s.overArm(x, y), z) - 0.058, Math.abs(at) - 0.032);
    },
    box([s.wrist[0] - 0.14, s.wrist[0] + 0.07], [s.wrist[1] - 0.07, s.wrist[1] + 0.14], [-0.09, 0.09]),
    0.0185,
    '@band',
    s.arm,
    { keep: 0.3, outline: () => 0.7 },
  );

  trousers(s, { waist: 1.0, hem: 0.73, hips: [0.18, 0.15], r: [0.112, 0.11, 0.122], color: '@shorts' });
  const leg = s.legShape([0.09, 0.064, 0.074, 0.046]);
  s.shade((x, y, z) => leg(Math.abs(x), y, z));
  s.twice(
    'leg',
    both(
      0.01,
      leg,
      (_x, y) => y - 0.84,
      (_x, y) => 0.12 - y,
    ),
    box([-0.02, 0.22], [0.1, 0.86], [-0.13, 0.13]),
    0.0225,
    skin,
    s.leg,
    { keep: 0.2 },
  );
  socks(s, leg, 0.23, '#ffffff', '@sash');
  shoes(s, { color: '@shoes', sole: '#ffffff', trim: '#ffe14d', shaft: 0.14, thick: 0.042, laces: '#ffffff' });

  const tilt = below([0, 1.915, 0], [0, 1, -0.16]);
  const band = both(0.012, shell(shape, 0.012, 0.075), (x, y, z) => Math.abs(tilt(x, y, z)) - 0.036);
  s.addHead('headband', band, HEAD_FRONT, 0.024, '@band', only('head'), {
    ...{ piece: 'headband', keep: 0.18, outline: () => 0.7 },
    colors: (m) => paint(m, '#ffffff', tilt, -0.009, 0.009),
  });
  const at = depthAt(grow(singlet, 0.0), 0, 1.13);
  const medal = union(
    0.004,
    (x, y, z) => Math.max(Math.hypot(x, y - 1.13) - 0.05, Math.abs(z - at - 0.02) - 0.011) * 0.9,
    pair(
      chain(
        [0, 1, 2, 3, 4].map((i): Vec => {
          const x = 0.012 + i * 0.027;
          const y = 1.175 + i * 0.078;
          return [x, y, Math.max(depthAt(union(0, grow(singlet, 0), trunk), x, y) + 0.008, 0)];
        }),
        [0.014, 0.014, 0.014, 0.014, 0.014],
      ),
    ),
  );
  s.add('medal', medal, box([-0.17, 0.17], [1.06, 1.53], [-0.04, 0.32]), 0.0135, '#2f6fe0', s.shirt, {
    ...{ piece: 'medal', keep: 0.3, outline: () => 0.35, bright: true },
    colors: (m) => {
      paint(m, '#ffcf33', (x, y) => Math.hypot(x, y - 1.13), -1, 0.058);
      paint(m, '#d99a12', (x, y) => Math.abs(Math.hypot(x, y - 1.13) - 0.034), -1, 0.005);
    },
  });
  return finish('runner', 'DourBhai', s, {
    singlet: '#0f8f4f',
    sash: '#e2283c',
    shorts: '#1b1f3a',
    shoes: '#ff4b2b',
    band: '#ff4b2b',
    hair: '#17111c',
  });
}
