import { chain, cone, cut, ellipsoid, grow, pair, smoothstep, sphere, union, type Sdf, type Vec } from '../../sdf.ts';
import type { Character } from '../../bake.ts';
import { paint } from '../../mesher.ts';
import { addHair, capOfHair, headOf, tuft } from '../head.ts';
import { box, only } from '../Sculptor.ts';
import { belt, buttons, collar, shoes, socks, top, topBox, trousers } from '../wardrobe.ts';
import { finish, HEAD_FRONT, INK } from './common.ts';

/** Two rings and a bridge. */
const glasses = (x: number, y: number, z: number, r: number, wide: number, back: number): Sdf =>
  union(
    0.008,
    pair((px, py, pz) => Math.hypot(Math.hypot(px - x, py - y) - r, pz - z + Math.max(0, px - x) * 0.25) - 0.0125),
    chain(
      [
        [-(x - r), y + 0.02, z],
        [0, y + 0.036, z + 0.012],
        [x - r, y + 0.02, z],
      ],
      [0.011, 0.011, 0.011],
    ),
    pair(cone([x + r - 0.005, y + 0.02, z - r * 0.25], [wide, y + 0.03, back], 0.011, 0.011)),
  );

/** Always sure that something is about to happen. */
export function nervous(): Character {
  const skin = '#c98d56';
  const shape = union(
    0.16,
    ellipsoid([0, 1.765, 0], [0.345, 0.39, 0.345]),
    ellipsoid([0, 1.52, 0.04], [0.235, 0.215, 0.235]),
    pair(sphere([0.15, 1.56, 0.17], 0.11)),
  );
  const head = headOf(
    {
      hips: 0.77,
      hipX: 0.088,
      chest: 1.06,
      shoulder: [0.19, 1.2],
      upperArm: 0.235,
      foreArm: 0.235,
      neck: 1.29,
      head: 1.41,
      headSize: 0.95,
      hand: 0.97,
      foot: 1,
    },
    {
      ...{ shape, skin, neck: 0.082, ear: { at: [0.372, 1.66, -0.02], r: [0.07, 0.135, 0.095] } },
      nose: union(
        0.03,
        cone([0, 1.68, 0.31], [0, 1.575, 0.42], 0.032, 0.05),
        pair(sphere([0.034, 1.568, 0.385], 0.028)),
      ),
      eye: { at: [0.142, 1.725, 0.29], r: [0.128, 0.15, 0.1], pupil: 0.78, iris: '#4a2a14' },
      brow: {
        color: '@hair',
        path: [
          [0.055, 1.955, 0.021],
          [0.13, 1.93, 0.024],
          [0.235, 1.865, 0.012],
        ],
      },
      mouth: { y: 1.43, kind: 'grimace' },
    },
  );
  const { sculptor: s, on } = head;

  const cap = capOfHair(head, 0.03, [0, 1.965, 0.2], [0, 1, -1.35], [0.4, 1.66, 0.03]);
  addHair(
    s,
    'sidePart',
    union(
      0.035,
      cap,
      // Combed over from the parting, and one strand that will not lie down.
      tuft([0.12, 2.1, 0.12], [-0.08, 2.14, 0.24], [-0.27, 2.02, 0.23], 0.085, 0.03),
      tuft([0.13, 2.1, 0.0], [-0.1, 2.17, 0.06], [-0.32, 2.03, 0.06], 0.085, 0.03),
      tuft([0.15, 2.09, 0.14], [0.25, 2.07, 0.19], [0.32, 1.95, 0.16], 0.06, 0.02),
      tuft([0.03, 2.1, -0.18], [0.05, 2.26, -0.22], [0.0, 2.33, -0.31], 0.045),
    ),
    '@hair',
  );
  addHair(
    s,
    'bowl',
    union(
      0.03,
      cut(
        0.02,
        grow(shape, 0.055),
        (_x, y, z) => y - 1.93 + smoothstep(0.05, -0.3, z) * 0.35,
        pair(ellipsoid([0.42, 1.64, 0], [0.14, 0.15, 0.13])),
      ),
      tuft([0.02, 2.14, -0.02], [0.05, 2.25, 0.0], [0.12, 2.3, 0.05], 0.05),
    ),
    '@hair',
  );

  const trunk = union(
    0.1,
    ellipsoid([0, 0.95, 0.012], [0.178, 0.31, 0.142]),
    ellipsoid([0, 1.1, 0], [0.19, 0.15, 0.135]),
    pair(sphere([0.15, 1.165, 0], 0.078)),
  );
  const cuff = { end: 0.2, r: [0.088, 0.115] } as const;
  const shirt = top(s, { trunk, sleeve: cuff, hem: 0.83, neck: ellipsoid([0, 1.33, 0.02], [0.095, 0.11, 0.11]) });
  s.shade(shirt.solid);
  s.add('shirt', shirt.cloth, topBox(s, 0.83, 0.2), 0.0245, '@shirt', s.shirt, {
    keep: 0.24,
    colors: (m) => {
      const front = (x: number, y: number) => s.alongArm(x, y) < 0.02 || s.overArm(x, y) < -0.13;
      for (const at of [-0.12, -0.06, 0.06, 0.12]) paint(m, '#ffffff', (x) => x - at, -0.0055, 0.0055, front);
      paint(m, '#ffffff', (px, y) => Math.min(s.alongArm(px, y) - 0.172, (s.overArm(px, y) + 0.14) * 3), 0);
    },
  });
  collar(s, 0.1, 1.275, '#ffffff');
  buttons(s, shirt.solid, 1.17, 0.93, 4, '#7b4a22');
  s.arms(skin, [0.052, 0.044, 0.05, 0.037], 0.12);

  const legs = trousers(s, {
    waist: 0.87,
    hem: 0.21,
    hips: [0.178, 0.15],
    r: [0.092, 0.076, 0.082],
    color: '@trousers',
  });
  belt(s, legs, 0.845, '#3a2015', '#e9c25a');
  const shin = s.legShape([0.06, 0.05, 0.05, 0.04]);
  socks(s, shin, 0.24, '#f2f2f2', '#d8304a');
  shoes(s, { color: '#4a2a1c', sole: '#1d1210', shaft: 0.14, laces: '#d9b48a' });

  s.addHead('glasses', glasses(0.146, 1.722, 0.415, 0.142, 0.36, 0.04), HEAD_FRONT, 0.0165, '@glasses', only('head'), {
    piece: 'glasses',
    keep: 0.34,
    outline: () => 0.35,
  });
  // Cold sweat.
  const drop = (x: number, y: number, r: number): Sdf => {
    const [px, py, pz] = on(x, y, 0.006);
    return union(0.02, sphere([px, py, pz], r), cone([px, py, pz], [px, py + r * 2.3, pz - 0.006], r * 0.7, 0.003));
  };
  s.addHead(
    'sweat',
    union(0, drop(-0.245, 1.92, 0.026), drop(0.285, 1.83, 0.022), drop(-0.29, 1.79, 0.017)),
    HEAD_FRONT,
    0.0135,
    '#9fe3ff',
    only('head'),
    {
      ...{ piece: 'sweat', bright: true, keep: 0.45, outline: () => 0.4 },
    },
  );
  // A cloth bag, held on to with the whole heart.
  const hip: Vec = [0.265, 0.78, 0.03];
  const bag = union(
    0.02,
    (x, y, z) => {
      const q = [Math.abs(x - hip[0]) - 0.032, Math.abs(y - hip[1]) - 0.1, Math.abs(z - hip[2]) - 0.095];
      return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - 0.022;
    },
    chain(
      [
        [0.262, 0.88, 0.12],
        [0.1, 1.07, 0.165],
        [-0.06, 1.2, 0.125],
        [-0.105, 1.262, 0.02],
        [-0.06, 1.2, -0.13],
        [0.1, 1.06, -0.16],
        [0.262, 0.88, -0.06],
      ],
      [0.019, 0.019, 0.019, 0.019, 0.019, 0.019, 0.019],
    ),
  );
  s.add('bag', bag, box([-0.18, 0.36], [0.62, 1.32], [-0.22, 0.24]), 0.0195, '@bag', (_x, y) => s.trunk(y), {
    ...{ piece: 'bag', keep: 0.26, outline: () => 0.7 },
    colors: (m) => {
      for (const at of [0.735, 0.8])
        paint(
          m,
          '#fff4dc',
          (_x, y) => y,
          at,
          at + 0.017,
          (x, y) => x > 0.21 && y < 0.86,
        );
    },
  });
  return finish('nervous', 'BhituBhai', s, {
    shirt: '#8fc7ee',
    trousers: '#7d5a3c',
    hair: INK,
    glasses: '#2b2b33',
    bag: '#d8453a',
  });
}
