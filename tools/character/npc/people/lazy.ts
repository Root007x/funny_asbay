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
} from '../../sdf.ts';
import type { Character } from '../../bake.ts';
import { paint } from '../../mesher.ts';
import { addHair, capOfHair, headOf, tuft } from '../head.ts';
import { box, only } from '../Sculptor.ts';
import { sandals } from '../wardrobe.ts';
import { finish, HEAD_FRONT } from './common.ts';

/** Would run, but not today. */
export function lazy(): Character {
  const skin = '#a86a3a';
  const shape = union(
    0.16,
    ellipsoid([0, 1.725, 0], [0.365, 0.35, 0.345]),
    ellipsoid([0, 1.5, 0.045], [0.355, 0.215, 0.285]),
    pair(sphere([0.215, 1.5, 0.155], 0.145)),
    ellipsoid([0, 1.38, 0.09], [0.22, 0.1, 0.17]),
  );
  const head = headOf(
    {
      hips: 0.61,
      hipX: 0.145,
      chest: 0.95,
      shoulder: [0.315, 1.1],
      upperArm: 0.22,
      foreArm: 0.205,
      neck: 1.19,
      head: 1.25,
      headSize: 1.0,
      hand: 1.08,
      foot: 1.02,
    },
    {
      ...{ shape, skin, neck: 0.15, beard: 0.9, blush: 0.8, ear: { at: [0.39, 1.62, -0.03], r: [0.05, 0.1, 0.08] } },
      nose: union(
        0.04,
        ellipsoid([0, 1.6, 0.385], [0.092, 0.075, 0.08]),
        pair(sphere([0.064, 1.583, 0.355], 0.044)),
        cone([0, 1.62, 0.36], [0, 1.72, 0.31], 0.04, 0.025),
      ),
      eye: { at: [0.15, 1.715, 0.285], r: [0.118, 0.12, 0.092], pupil: 0.95, iris: '#3f2412', lid: 0.56, slope: 0.16 },
      brow: {
        color: '@hair',
        path: [
          [0.07, 1.885, 0.03],
          [0.16, 1.895, 0.034],
          [0.27, 1.842, 0.016],
        ],
      },
      mouth: { y: 1.425, kind: 'slack', size: 1.05 },
    },
  );
  const { sculptor: s, on } = head;

  addHair(
    s,
    'bedhead',
    union(
      0.04,
      capOfHair(head, 0.03, [0, 1.94, 0.2], [0, 1, -1.25], [0.42, 1.62, 0.02]),
      // Slept on the left side.
      tuft([-0.16, 2.0, 0.08], [-0.33, 2.13, 0.08], [-0.5, 2.1, 0.13], 0.11),
      tuft([-0.2, 1.95, -0.1], [-0.4, 2.03, -0.12], [-0.54, 1.96, -0.12], 0.105),
      tuft([-0.05, 2.04, 0.0], [-0.12, 2.22, 0.02], [-0.25, 2.32, 0.02], 0.11),
      tuft([0.04, 2.04, -0.14], [0.02, 2.19, -0.22], [-0.1, 2.27, -0.32], 0.11),
      tuft([0.1, 2.03, 0.08], [0.15, 2.12, 0.18], [0.09, 2.1, 0.3], 0.09),
      tuft([-0.1, 1.97, -0.26], [-0.2, 2.0, -0.42], [-0.33, 1.95, -0.5], 0.1),
    ),
    '@hair',
  );
  addHair(
    s,
    'balding',
    union(
      0.02,
      cut(
        0.03,
        grow(shape, 0.034),
        (_x, y, z) => 1.52 - y - z * 0.4,
        (_x, y, z) => y - 1.86 - z * 0.12,
        (_x, y, z) => z - 0.05 + (y - 1.7) * 0.2,
        pair(ellipsoid([0.42, 1.62, 0.02], [0.12, 0.13, 0.12])),
      ),
      ...[-0.05, 0.03, 0.11].map((x) =>
        chain(
          [
            [-0.3, 1.9, -0.05 + x],
            [-0.05, 2.09, 0.05 + x],
            [0.2, 2.02, 0.09 + x],
          ],
          [0.016, 0.013, 0.006],
        ),
      ),
    ),
    '@hair',
  );
  const [, my, mz] = on(0, 1.52, 0.02);
  // Hangs down as tired as the rest.
  const bush = pair(
    chain(
      [
        [0.0, my + 0.01, mz],
        [0.085, my + 0.004, mz - 0.012],
        [0.165, my - 0.055, mz - 0.075],
        [0.185, my - 0.125, mz - 0.11],
      ],
      [0.042, 0.046, 0.034, 0.012],
      0.02,
    ),
    0.01,
  );
  s.addHead('moustache', bush, HEAD_FRONT, 0.0185, '@hair', only('head'), { keep: 0.3, outline: () => 0.6 });

  const belly = ellipsoid([0, 0.83, 0.085], [0.36, 0.31, 0.345]);
  const trunk = union(
    0.12,
    belly,
    ellipsoid([0, 1.05, 0], [0.3, 0.18, 0.215]),
    pair(sphere([0.265, 1.075, 0], 0.112)),
    pair(ellipsoid([0.13, 1.02, 0.17], [0.13, 0.1, 0.1])),
  );
  const vestShape = cut(
    0.014,
    both(0.02, grow(trunk, 0.027), (_x, y, z) => 0.735 + z * 0.1 - y),
    pair(ellipsoid([0.385, 1.12, 0], [0.15, 0.19, 0.26])),
    ellipsoid([0, 1.25, 0.12], [0.175, 0.225, 0.24]),
    ellipsoid([0, 1.26, -0.12], [0.16, 0.14, 0.2]),
  );
  s.shade(trunk);
  const bodyBox = box([-0.46, 0.46], [0.5, 1.3], [-0.36, 0.52]);
  // A little smaller below the cloth, or the skin would come through where both bend.
  const under: Sdf = (x, y, z) => trunk(x, y, z) + 0.022 * smoothstep(0.012, -0.012, vestShape(x, y, z));
  const navel = sphere([0, 0.742, 0.44], 0.026);
  s.add(
    'body',
    cut(
      0.015,
      both(0.02, under, (_x, y) => 0.55 - y),
      navel,
    ),
    bodyBox,
    0.032,
    skin,
    s.shirt,
    {
      tint: (x, y, z) =>
        Math.exp(-(x ** 2 + (y - 0.742) ** 2 + (z - 0.43) ** 2) / 0.0012) > 0.4 ? [0.72, 0.64, 0.66] : [1, 1, 1],
    },
  );
  s.add('vest', vestShape, bodyBox, 0.0225, '@vest', s.shirt, {
    keep: 0.24,
    colors: (m) => {
      paint(m, '@trim', (_x, y, z) => z * 0.1 - y, -0.762);
      // It has not seen soap since the rains.
      paint(
        m,
        '#e3cfa0',
        (x, y) => Math.hypot(x - 0.09, (y - 0.93) * 1.3),
        -1,
        0.036,
        (_x, _y, z) => z > 0,
      );
    },
  });
  s.arms(skin, [0.092, 0.074, 0.08, 0.055]);

  const waist = 0.7;
  const hem = 0.21;
  const outer: Sdf = (x, y, z) => {
    const k = (waist - y) / (waist - hem);
    const angle = Math.atan2(z, x);
    const fold = (Math.cos(angle * 9 + 0.6) + Math.cos(angle * 5)) * 0.009 * smoothstep(0.15, 1, k);
    // The belly hangs over it.
    const r = 0.29 + Math.sin(Math.min(1, Math.max(0, k)) * 1.5) * 0.045 + fold;
    const tilt = z * 0.16;
    return Math.max((Math.hypot(x, (z - 0.02) / 0.86) - r) * 0.86, y - waist + tilt, hem - y);
  };
  s.shade(outer);
  const lungi = cut(0.012, outer, (x, y, z) => Math.max(outer(x, Math.max(y, hem + 0.1), z) + 0.042, y - hem - 0.16));
  s.add(
    'lungi',
    lungi,
    box([-0.42, 0.42], [hem - 0.03, waist + 0.1], [-0.36, 0.38]),
    0.025,
    '@lungi',
    s.skirt(waist - 0.06),
    {
      keep: 0.14,
      colors: (m) => {
        const height: Sdf = (_x, y) => y;
        for (const y of [0.31, 0.46]) paint(m, '@check', height, y, y + 0.03);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI + 0.13;
          paint(m, '@check', (x, _y, z) => x * Math.sin(a) - z * Math.cos(a), -0.0085, 0.0085);
        }
      },
    },
  );
  s.add(
    'knot',
    union(0.03, sphere([0.02, 0.625, 0.33], 0.045), cone([0.02, 0.62, 0.335], [0.07, 0.52, 0.355], 0.03, 0.05)),
    box([-0.06, 0.16], [0.44, 0.7], [0.24, 0.44]),
    0.02,
    '@lungi',
    s.skirt(waist - 0.06),
    { keep: 0.35 },
  );
  const leg = s.legShape([0.1, 0.075, 0.08, 0.052]);
  s.shade((x, y, z) => leg(Math.abs(x), y, z));
  s.twice(
    'leg',
    both(
      0.01,
      leg,
      (_x, y) => y - 0.34,
      (_x, y) => 0.09 - y,
    ),
    box([0.02, 0.27], [0.07, 0.36], [-0.13, 0.13]),
    0.024,
    skin,
    s.leg,
    { keep: 0.25 },
  );
  sandals(s, skin, '#5b3a22', '#2d62c4');

  // Over the shoulder, for the sweat of others.
  const cloth: Sdf = (x, y, z) => {
    const over = Math.abs(trunk(x, y, z) - 0.014 - Math.cos(x * 80) * 0.004) - 0.034;
    const across = Math.abs(x - 0.175 - Math.max(0, 1.05 - y) * 0.06) - 0.068;
    return Math.max(over, across, (z > 0 ? 0.76 : 0.86) - y);
  };
  s.add('gamchha', cloth, box([0.06, 0.32], [0.72, 1.26], [-0.32, 0.5]), 0.0185, '@gamchha', s.shirt, {
    ...{ piece: 'gamchha', keep: 0.16, outline: () => 0.6 },
    colors: (m) => {
      const along_: Sdf = (_x, y) => y;
      for (const y of [0.79, 0.86, 0.93, 1.0]) paint(m, '#fff4dc', along_, y, y + 0.018);
    },
  });
  const maskTilt = below([0, 1.93, 0], [0, 1, -0.28]);
  const band = both(0.01, shell(shape, 0.02, 0.075), (x, y, z) => Math.abs(maskTilt(x, y, z)) - 0.024);
  const pad = both(0.02, shell(shape, 0.03, 0.1), (x, y, z) =>
    z > 0
      ? union(
          0.05,
          (px, py) => Math.hypot(px * 0.8 - 0.09, py - 1.935) - 0.1,
          (px, py) => Math.hypot(px * 0.8 + 0.09, py - 1.935) - 0.1,
        )(x, y, z)
      : 1,
  );
  s.addHead('eyeMask', union(0.01, band, pad), HEAD_FRONT, 0.024, '@mask', only('head'), {
    piece: 'eyeMask',
    keep: 0.28,
    outline: () => 0.7,
  });
  return finish('lazy', 'AlsheBhai', s, {
    vest: '#fbf8ee',
    trim: '#d9d2bd',
    lungi: '#1f8a5b',
    check: '#f3e6b8',
    gamchha: '#e0332f',
    hair: '#241a1d',
    mask: '#6a4fb8',
  });
}
