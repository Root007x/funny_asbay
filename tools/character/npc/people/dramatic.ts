import { along, both, chain, cut, ellipsoid, pair, smoothstep, sphere, union, type Sdf, type Vec } from '../../sdf.ts';
import type { Character } from '../../bake.ts';
import { paint, score } from '../../mesher.ts';
import { addHair, capOfHair, headOf, tuft } from '../head.ts';
import { box, only } from '../Sculptor.ts';
import { buttons, shoes, top, topBox } from '../wardrobe.ts';
import { finish, HEAD_FRONT } from './common.ts';

/** Every sentence is the last act. */
export function dramatic(): Character {
  const skin = '#d0965f';
  const shape = union(
    0.14,
    ellipsoid([0, 1.745, -0.005], [0.32, 0.37, 0.33]),
    ellipsoid([0, 1.51, 0.05], [0.215, 0.255, 0.225]),
    pair(sphere([0.165, 1.6, 0.18], 0.095)),
    sphere([0, 1.335, 0.17], 0.075),
  );
  const head = headOf(
    {
      hips: 0.92,
      hipX: 0.092,
      chest: 1.27,
      shoulder: [0.222, 1.44],
      upperArm: 0.285,
      foreArm: 0.275,
      neck: 1.53,
      head: 1.68,
      headSize: 0.9,
      hand: 1.04,
      foot: 1.05,
    },
    {
      ...{ shape, skin, neck: 0.082, blush: 1.2, ear: { at: [0.335, 1.64, -0.02], r: [0.042, 0.1, 0.07] } },
      nose: union(
        0.025,
        chain(
          [
            [0, 1.74, 0.31],
            [0, 1.655, 0.42],
            [0, 1.572, 0.405],
          ],
          [0.03, 0.036, 0.034],
          0.03,
        ),
        pair(sphere([0.032, 1.575, 0.365], 0.026)),
      ),
      eye: { at: [0.135, 1.735, 0.275], r: [0.117, 0.142, 0.093], pupil: 1.05, iris: '#2f5d3a', lid: 0.2, slope: 0.3 },
      brow: {
        color: '@hair',
        path: [
          [0.045, 1.95, 0.02],
          [0.125, 1.97, 0.024],
          [0.245, 1.89, 0.012],
        ],
      },
      mouth: { y: 1.43, kind: 'wail' },
    },
  );
  const { sculptor: s, on } = head;

  const crown = capOfHair(head, 0.034, [0, 2.05, 0.2], [0, 1, -1.5], [0.4, 1.66, 0.06]);
  const wave = (side: number, x: number, z: number, long: number, r: number): Sdf =>
    chain(
      Array.from({ length: 7 }, (_, i): Vec => {
        const k = i / 6;
        return [
          side * (x + Math.sin(k * 7) * 0.035 + k * 0.05),
          1.98 - k * long,
          z - k * 0.05 + Math.cos(k * 7) * 0.02,
        ];
      }),
      Array.from({ length: 7 }, (_, i) => r * (1 - (i / 6) ** 3 * 0.75)),
      0.02,
    );
  addHair(
    s,
    'waves',
    union(
      0.03,
      crown,
      chain(
        [
          [-0.05, 2.1, 0.17],
          [0.12, 2.16, 0.25],
          [0.3, 2.02, 0.22],
          [0.36, 1.84, 0.13],
        ],
        [0.075, 0.09, 0.08, 0.05],
        0.04,
      ),
      chain(
        [
          [-0.06, 2.1, 0.14],
          [-0.2, 2.1, 0.2],
          [-0.33, 1.95, 0.14],
        ],
        [0.075, 0.08, 0.055],
        0.04,
      ),
      ...[1, -1].flatMap((side) => [
        wave(side, 0.31, 0.02, 0.66, 0.075),
        wave(side, 0.27, -0.13, 0.76, 0.095),
        wave(side, 0.15, -0.25, 0.82, 0.105),
      ]),
      wave(1, 0.0, -0.29, 0.82, 0.1),
    ),
    '@hair',
    { cell: 0.034, keep: 0.22 },
  );
  addHair(
    s,
    'bun',
    union(
      0.025,
      crown,
      ...[-0.18, -0.06, 0.06, 0.18].map((x) =>
        chain(
          [
            [x, 2.04, 0.2],
            [x * 1.1, 2.14, 0],
            [x * 0.5, 2.1, -0.22],
          ],
          [0.045, 0.06, 0.055],
        ),
      ),
      ellipsoid([0, 2.2, -0.24], [0.13, 0.12, 0.12]),
      tuft([0.03, 2.28, -0.26], [0.1, 2.36, -0.3], [0.19, 2.35, -0.36], 0.045),
    ),
    '@hair',
  );
  const [, my, mz] = on(0, 1.528, 0.006);
  const curl = pair(
    chain(
      [
        [0.006, my, mz],
        [0.07, my + 0.004, mz - 0.012],
        [0.145, my - 0.022, mz - 0.05],
        [0.21, my + 0.012, mz - 0.075],
        [0.222, my + 0.07, mz - 0.075],
        [0.18, my + 0.085, mz - 0.062],
      ],
      [0.02, 0.024, 0.02, 0.0145, 0.011, 0.008],
      0.008,
    ),
  );
  s.addHead('moustache', curl, HEAD_FRONT, 0.0135, '@hair', only('head'), { keep: 0.32, outline: () => 0.4 });

  const trunk = union(
    0.1,
    ellipsoid([0, 1.3, 0], [0.205, 0.19, 0.145]),
    ellipsoid([0, 1.07, 0], [0.168, 0.3, 0.135]),
    pair(sphere([0.175, 1.405, 0], 0.085)),
  );
  // To the knees, and wide enough to turn in.
  const hem = 0.42;
  const skirt: Sdf = (x, y, z) => {
    const k = Math.min(1, Math.max(0, (1.06 - y) / (1.06 - hem)));
    const angle = Math.atan2(z, x);
    const fold = (Math.cos(angle * 8) + Math.cos(angle * 5 + 1) * 0.6) * 0.013 * k;
    const r = 0.168 + k ** 1.1 * 0.125 + fold;
    return Math.max((Math.hypot(x, z / 0.86) - r) * 0.82, y - 1.1, hem - y);
  };
  const bell = { end: 0.47, r: [0.088, 0.108], open: true } as const;
  const upper = top(s, {
    trunk,
    sleeve: bell,
    hem: 0,
    neck: ellipsoid([0, 1.56, 0.03], [0.088, 0.13, 0.1]),
    loose: 0.014,
  });
  const solid = union(0.08, upper.solid, skirt);
  s.shade(solid);
  const slit = pair((x, y, z) => Math.max(Math.abs(z) - 0.004 - (0.62 - y) * 0.09, y - 0.62, 0.12 - x));
  const panjabi = cut(
    0.012,
    both(0.012, union(0.08, upper.cloth, skirt), (_x, y) => hem - y),
    (x, y, z) => Math.max(skirt(x, Math.max(y, hem + 0.1), z) + 0.04, y - hem - 0.2),
    slit,
  );
  const lower = s.skirt(s.build.hips - 0.02, 0.1);
  s.add(
    'panjabi',
    panjabi,
    topBox(s, hem, 0.47),
    0.0265,
    '@panjabi',
    (x, y, z) => (y < s.build.hips + 0.02 ? lower(x, y, z) : s.shirt(x, y)),
    {
      keep: 0.24,
      colors: (m) => {
        paint(m, '@gold', (_x, y) => y, hem + 0.022, hem + 0.056);
        paint(m, '@gold', (x, y) => Math.min(s.alongArm(x, y) - 0.425, (s.overArm(x, y) + 0.17) * 3), 0);
        score(m, (_x, y) => y, 1.12);
        for (const at of [-0.028, 0.028])
          paint(
            m,
            '@gold',
            (x) => x - at,
            -0.007,
            0.007,
            (_x, y, z) => z > 0 && y > 1.12,
          );
      },
    },
  );
  // The standing collar.
  s.add(
    'collar',
    (x, y, z) =>
      Math.max(
        Math.abs(Math.hypot(x, z + 0.004) - 0.096 - (1.52 - y) * 0.2) - 0.019,
        Math.abs(y - 1.525) - 0.03,
        z > 0 ? 0.014 - Math.abs(x) : -1,
      ),
    box([-0.14, 0.14], [1.47, 1.58], [-0.14, 0.14]),
    0.0145,
    '@panjabi',
    s.shirt,
    { keep: 0.3, outline: () => 0.5 },
  );
  buttons(s, solid, 1.42, 1.2, 4, '#fff4dc', 0.012);
  s.arms(skin, [0.05, 0.043, 0.048, 0.037], 0.38);

  const pajama = chain([along(s.thigh, [[0, -1, 0], 0.1]), s.knee, [s.ankle[0], 0.13, 0]], [0.09, 0.075, 0.056], 0.02);
  const ruffled: Sdf = (x, y, z) => pajama(x, y, z) - Math.sin(y * 95) * 0.005 * smoothstep(0.36, 0.2, y);
  s.shade((x, y, z) => pajama(Math.abs(x), y, z));
  s.twice(
    'pajama',
    both(
      0.01,
      ruffled,
      (_x, y) => y - 0.6,
      (_x, y) => 0.12 - y,
    ),
    box([-0.02, 0.22], [0.1, 0.62], [-0.13, 0.13]),
    0.021,
    '@pajama',
    s.leg,
    { keep: 0.28 },
  );
  shoes(s, { color: '@shoes', sole: '#6e3418', trim: '#b5232f', point: 0.075, curl: 0.075, shaft: 0.105 });

  // One end in front, the other thrown over the shoulder.
  const ring: Sdf = (x, y, z) => {
    const r = Math.hypot(x / 1.12, z + 0.005) - 0.142;
    const dip = y - 1.475 + z * 0.4 + Math.abs(x) * 0.14;
    return Math.hypot(r, dip * 0.72) - 0.05 - Math.sin(Math.atan2(z, x) * 7 + dip * 60) * 0.006;
  };
  const hang =
    (side: number, front: boolean, to: number): Sdf =>
    (x, y, z) => {
      const middle = side * (0.1 + (1.42 - y) * 0.05);
      const cloth = Math.abs(solid(x, y, z) - 0.008 - Math.cos((x - middle) * 70) * 0.006) - 0.034;
      return Math.max(
        cloth,
        Math.abs(x - middle) - 0.06 - (1.42 - y) * 0.03,
        y - 1.46,
        to - y,
        front ? 0.01 - z : z + 0.01,
      );
    };
  s.add(
    'shawl',
    union(0.03, ring, hang(1, true, 0.86), hang(-1, false, 0.72)),
    box([-0.32, 0.32], [0.68, 1.58], [-0.34, 0.34]),
    0.0215,
    '@shawl',
    (x, y) => (y < 1.0 ? s.trunk(y) : s.shirt(x * 0.5, y)),
    {
      ...{ piece: 'shawl', keep: 0.13, outline: () => 0.7 },
      colors: (m) => {
        for (const [a, b] of [
          [0.88, 0.9],
          [0.92, 0.935],
        ]) {
          paint(
            m,
            '#c2261f',
            (_x, y) => y,
            a,
            b,
            (_x, _y, z) => z > 0,
          );
          paint(
            m,
            '#c2261f',
            (_x, y) => y,
            a - 0.14,
            b - 0.14,
            (_x, _y, z) => z < 0,
          );
        }
      },
    },
  );
  const petal = (a: number, r: number, z: number): Sdf =>
    ellipsoid([0.42 + z * 0.8, 1.88 + Math.sin(a) * r, 0.13 + Math.cos(a) * r], [0.03, 0.045, 0.045]);
  const rose = union(
    0.006,
    sphere([0.45, 1.88, 0.13], 0.036),
    ...[0, 1, 2, 3, 4].map((i) => petal((i / 5) * Math.PI * 2, 0.048, 0)),
  );
  s.addHead('rose', union(0.004, rose), box([0.32, 0.56], [1.74, 2.02], [0, 0.27]), 0.0145, '@rose', only('head'), {
    piece: 'rose',
    keep: 0.35,
    outline: () => 0.5,
  });
  return finish('dramatic', 'NatukeBhai', s, {
    panjabi: '#6d2fa3',
    gold: '#f2b632',
    pajama: '#fdf6e6',
    shawl: '#ffc21f',
    shoes: '#e8a62c',
    hair: '#2a1712',
    rose: '#e8203f',
  });
}
