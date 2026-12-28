/** Clothes and shoes that more than one figure can wear. */
import { foot, sole, strap } from '../body.ts';
import { DOWN_ARM } from '../limbs.ts';
import { paint } from '../mesher.ts';
import {
  along,
  both,
  chain,
  cone,
  cut,
  ellipsoid,
  grow,
  pair,
  smoothstep,
  sphere,
  union,
  type Sdf,
  type Vec,
} from '../sdf.ts';
import { box, type Sculptor } from './Sculptor.ts';

/** The sandals and the bare foot are the player's; its ankle is there. */
const PLAYER_ANKLE = 0.125;

export interface Sleeve {
  /** Where on the arm it ends. */
  end: number;
  /** At the shoulder and at the end. */
  r: readonly [number, number];
  /** Hollow at the end, for arms that come out of it bare. */
  open?: boolean;
}

/** A left sleeve down to `end`; flip or pair it for both. */
export function sleeve(s: Sculptor, { end, r: [top, low] }: Sleeve): Sdf {
  const long = end > s.build.upperArm;
  const last = along(s.shoulder, [DOWN_ARM, end + 0.05]);
  const shape = long
    ? chain([along(s.shoulder, [DOWN_ARM, -0.03]), s.elbow, last], [top, (top + low) / 2, low], 0.02)
    : cone(along(s.shoulder, [DOWN_ARM, -0.03]), last, top, low);
  return both(0.012, shape, (x, y) => s.alongArm(x, y) - end);
}

/** The hole a bare arm comes out of. */
export const sleeveHole = (s: Sculptor, { end, r: [, low] }: Sleeve): Sdf =>
  cone(along(s.shoulder, [DOWN_ARM, end - 0.03]), along(s.shoulder, [DOWN_ARM, end + 0.12]), low - 0.05, low - 0.03);

export interface Top {
  /** The trunk below the cloth. */
  trunk: Sdf;
  sleeve: Sleeve;
  hem: number;
  /** The hole for the neck. */
  neck: Sdf;
  /** How far it stands off the trunk. */
  loose?: number;
}

/** A shirt: the solid that throws shade, and the cloth itself. */
export function top(s: Sculptor, t: Top): { solid: Sdf; cloth: Sdf } {
  const solid = union(0.06, grow(t.trunk, t.loose ?? 0.012), pair(sleeve(s, t.sleeve)));
  const cloth = cut(
    0.012,
    both(0.025, solid, (_x, y, z) => t.hem + z * 0.05 - y),
    t.neck,
    ...(t.sleeve.open === false ? [] : [pair(sleeveHole(s, t.sleeve))]),
  );
  return { solid, cloth };
}

/** Where shirts are looked for. */
export function topBox(s: Sculptor, hem: number, end: number): [Vec, Vec] {
  const [x, y] = along(s.shoulder, [DOWN_ARM, end + 0.02]);
  const wide = Math.max(x + 0.14, 0.42);
  return box([-wide, wide], [Math.min(hem - 0.08, y - 0.16), s.build.neck + 0.12], [-0.42, 0.56]);
}

/** A turned-down collar round the neck, open in front. */
export function collar(s: Sculptor, r: number, at: number, color: string): void {
  const f = union(0.01, (x, y, z) => {
    const ring = Math.hypot(x, z + 0.01) - r - (at - y) * 0.42;
    const front = smoothstep(0.02, 0.16, z);
    const low = at - 0.052 - front * 0.028;
    const gap = 0.018 + (at + 0.02 - y) * 0.45 - Math.abs(x);
    return Math.max(Math.abs(ring) - 0.019, y - at - 0.012, low - y, z > 0 ? gap : -1);
  });
  s.add('collar', f, box([-0.26, 0.26], [at - 0.12, at + 0.05], [-0.26, 0.26]), 0.0135, color, s.shirt, {
    keep: 0.3,
    outline: () => 0.5,
  });
}

/** A row of small round buttons down the front of a shape. */
export function buttons(s: Sculptor, on: Sdf, from: number, to: number, count: number, color: string, r = 0.013): void {
  const dots = Array.from({ length: count }, (_, i) => {
    const y = from + ((to - from) * i) / (count - 1);
    let z = 0.7;
    for (let k = 0; k < 60; k++) z -= Math.max(on(0, y, z), 0) * 0.8;
    return ellipsoid([0, y, z], [r, r, r * 0.6]);
  });
  s.add('buttons', union(0, ...dots), box([-0.04, 0.04], [to - 0.04, from + 0.04], [0, 0.6]), 0.0105, color, s.shirt, {
    ink: false,
    keep: 0.5,
  });
}

export interface Trousers {
  waist: number;
  hem: number;
  /** Half the width and depth of the hips. */
  hips: readonly [number, number];
  /** At the thigh, the knee and the hem. */
  r: readonly [number, number, number];
  color: string;
  cell?: number;
}
/** Trousers or shorts, by where they end. */
export function trousers(s: Sculptor, t: Trousers): Sdf {
  const [thigh, knee, hem] = t.r;
  const end: Vec = [s.ankle[0], t.hem - 0.03, 0];
  const long = t.hem < s.knee[1] - 0.05;
  const leg = long
    ? chain([along(s.thigh, [[0, 1, 0], 0.02]), s.knee, end], [thigh, knee, hem], 0.02)
    : cone(along(s.thigh, [[0, 1, 0], 0.02]), end, thigh, hem);
  const solid = both(
    0.012,
    union(0.07, ellipsoid([0, s.build.hips + 0.02, 0], [t.hips[0], 0.17, t.hips[1]]), pair(leg)),
    (_x, y) => y - t.waist,
    (_x, y) => t.hem - y,
  );
  // Seen from below, one can look into them a little.
  const hole = pair(sphere(along(end, [[0, 1, 0], 0.01]), hem - 0.036));
  s.shade(solid);
  const wide = Math.max(t.hips[0], s.build.hipX + thigh) + 0.05;
  s.add(
    'trousers',
    cut(0.01, solid, hole),
    box([-wide, wide], [t.hem - 0.03, t.waist + 0.03], [-0.36, 0.36]),
    t.cell ?? 0.025,
    t.color,
    s.trousers,
  );
  return solid;
}

export function belt(s: Sculptor, round: Sdf, at: number, color: string, buckle: string, piece?: string): void {
  s.add(
    'belt',
    both(0.008, grow(round, 0.014), (_x, y) => Math.abs(y - at) - 0.026),
    box([-0.42, 0.42], [at - 0.05, at + 0.05], [-0.4, 0.5]),
    0.02,
    color,
    s.trousers,
    { keep: 0.3, outline: () => 0.6, piece },
  );
  let z = 0.7;
  for (let k = 0; k < 60; k++) z -= Math.max(round(0, at, z), 0) * 0.8;
  const frame: Sdf = (x, y, pz) =>
    Math.max(
      Math.abs(Math.max(Math.abs(x) - 0.034, Math.abs(y - at) - 0.027)) - 0.0085,
      Math.abs(pz - z - 0.02) - 0.009,
    );
  s.add('buckle', frame, box([-0.06, 0.06], [at - 0.05, at + 0.05], [z - 0.02, z + 0.06]), 0.0085, buckle, s.trousers, {
    ink: false,
    keep: 0.4,
    piece,
  });
}

// ---- Feet

/** Bare feet in sandals. */
export function sandals(s: Sculptor, skin: string, leather: string, straps: string): void {
  const dx = s.ankle[0] - PLAYER_ANKLE;
  const k = s.build.foot;
  const at =
    (f: Sdf): Sdf =>
    (x, y, z) =>
      f(x - dx, y, z / k);
  const place = (top_: number): [Vec, Vec] => box([Math.min(0, dx), 0.24 + dx], [-0.02, top_], [-0.14 * k, 0.26 * k]);
  s.twice('foot', at(foot), place(0.2), 0.0145, skin, s.foot, { keep: 0.13, outline: () => 0.45 });
  s.twice('sole', at(sole), place(0.06), 0.019, leather, s.foot, { outline: () => 0.6 });
  s.twice('strap', at(strap), place(0.16), 0.0105, straps, s.foot, { keep: 0.25, outline: () => 0.35 });
}

export interface Shoe {
  color: string | ((side: 'L' | 'R') => string);
  sole: string;
  /** Another colour for the toe cap and the heel. */
  trim?: string;
  /** How far the toe is drawn out to a point, and how much that point curls up. */
  point?: number;
  curl?: number;
  /** How high the shaft reaches. */
  shaft?: number;
  /** The thickness of the sole. */
  thick?: number;
  laces?: string;
}
export function shoes(s: Sculptor, o: Shoe): void {
  const x = s.ankle[0] + 0.006;
  const k = s.build.foot;
  const { point = 0, curl = 0, shaft = 0.15, thick = 0.03 } = o;
  const tip: Vec = [x, 0.055 + curl * 0.5, (0.215 + point) * k];
  const body = union(
    0.05,
    ellipsoid([x, 0.07 + thick * 0.4, 0.1 * k], [0.08 - point * 0.14, 0.055, 0.125 * k]),
    ellipsoid([x, 0.085, -0.03 * k], [0.065, 0.07, 0.075 * k]),
    cone([s.ankle[0], shaft + 0.02, -0.006], [x, 0.09, 0.0], 0.062, 0.058),
    ...(point
      ? [
          chain(
            [[x, 0.06, 0.13 * k], tip, along(tip, [[0, 1, 0], curl], [[0, 0, 1], 0.012 - curl * 0.3])],
            [0.052, 0.022, 0.014],
            0.02,
          ),
        ]
      : []),
  );
  const upper = cut(
    0.01,
    both(
      0.012,
      body,
      (_x, y) => thick * 0.7 - y,
      (_x, y) => y - shaft,
    ),
    cone([s.ankle[0], shaft + 0.05, -0.006], [s.ankle[0], shaft - 0.02, -0.006], 0.05, 0.044),
  );
  const print: Sdf = (px, _y, z) => {
    const f = z / k;
    return (
      Math.min(
        Math.hypot(px - x, f + 0.03) - 0.064,
        Math.hypot(px - x, f - 0.13) - 0.083 + point * 0.14,
        Math.max(Math.abs(px - x) - 0.066, Math.abs(f - 0.05) - 0.09),
        point
          ? Math.max(
              Math.abs(px - x) - 0.05 * smoothstep(0.24 + point, 0.13, f),
              Math.abs(f - 0.17 - point / 2) - 0.05 - point / 2,
            )
          : 1,
      ) * 0.9
    );
  };
  const slab: Sdf = (px, y, z) => {
    const flat = print(px, y, z);
    const high = Math.abs(y - thick / 2) - thick / 2 + 0.008;
    return Math.hypot(Math.max(flat, 0), Math.max(high, 0)) + Math.min(Math.max(flat, high), 0) - 0.008;
  };
  const place = (from: number, to: number): [Vec, Vec] =>
    box([x - 0.13, x + 0.13], [from, to], [-0.16 * k, (0.27 + point) * k]);
  s.shade((px, y, z) => body(Math.abs(px), y, z));
  const { trim, laces } = o;
  s.twice('shoe', upper, place(0, Math.max(shaft, curl + 0.1) + 0.03), 0.0175, o.color, s.foot, {
    keep: 0.2,
    outline: () => 0.6,
    ...(trim && {
      colors: (m) => {
        paint(m, trim, (_x, _y, z) => z / k, 0.158);
        paint(m, trim, (_x, y, z) => -z / k - Math.abs(y - 0.08) * 0.3, 0.068);
      },
    }),
  });
  s.twice('sole', slab, place(-0.02, thick + 0.02), 0.0185, o.sole, s.foot, { outline: () => 0.6, keep: 0.25 });
  if (laces) {
    const on = (px: number, z: number): Vec => {
      let y = 0.3;
      for (let i = 0; i < 50; i++) y -= Math.max(upper(px, y, z), 0) * 0.8;
      return [px, y + 0.001, z];
    };
    const row = [0.075, 0.105, 0.135].map((z) =>
      chain([on(x - 0.036, z * k), on(x, z * k), on(x + 0.036, z * k)], [0.009, 0.009, 0.009]),
    );
    s.twice('laces', union(0, ...row), place(0.04, 0.2), 0.0105, laces, s.foot, { ink: false, keep: 0.35 });
  }
}

/** A sock from the shoe up. */
export function socks(
  s: Sculptor,
  leg: Sdf,
  to: number,
  color: string | ((side: 'L' | 'R') => string),
  rim: string,
): void {
  const f = both(
    0.008,
    grow(leg, 0.011),
    (_x, y) => y - to,
    (_x, y) => 0.1 - y,
  );
  const x = s.ankle[0];
  s.twice('sock', f, box([x - 0.12, x + 0.12], [0.08, to + 0.02], [-0.13, 0.13]), 0.019, color, s.leg, {
    outline: () => 0.7,
    colors: (m) => paint(m, rim, (_x, y) => y, to - 0.024),
  });
}

export const ball = (x: number, y: number, z: number, r: number) => sphere([x, y, z], r);
