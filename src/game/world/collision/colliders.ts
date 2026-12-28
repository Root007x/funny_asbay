import type { Box } from '../types';

/** What an obstacle is. Only for reading: everything stops people in the same way. */
export type ColliderKind =
  | 'building'
  | 'wall'
  | 'stall'
  | 'vehicle'
  | 'tree'
  | 'pole'
  | 'furniture'
  | 'animal'
  /** The end of the world; see areas.ts. */
  | 'boundary';

/** The shape of an obstacle as seen from above, with the box round it, which is all that a quick look needs. */
export interface Collider extends Box {
  readonly kind: ColliderKind;
  /** How high it is. Whoever has their feet above this passes over it, and can stand on it. */
  readonly top: number;
  /** Its middle. */
  readonly x: number;
  readonly z: number;
  /** Set for something round. */
  readonly r: number;
  /** Half the length and depth of a box, and the direction of its length. */
  readonly hw: number;
  readonly hd: number;
  readonly ux: number;
  readonly uz: number;
}

/** Nobody gets over it. */
export const TALL = Infinity;

/** A box turned by `turn` radians, as Three.js turns things about y. */
export function boxCollider(
  kind: ColliderKind,
  x: number,
  z: number,
  w: number,
  d: number,
  turn = 0,
  top = TALL,
): Collider {
  let ux = Math.cos(turn);
  let uz = -Math.sin(turn);
  // Nearly straight is straight: most things are, and rounding must not tilt them.
  if (Math.abs(ux) < 1e-6) [ux, uz] = [0, Math.sign(uz)];
  else if (Math.abs(uz) < 1e-6) [ux, uz] = [Math.sign(ux), 0];
  const [hw, hd] = [w / 2, d / 2];
  const reachX = Math.abs(ux) * hw + Math.abs(uz) * hd;
  const reachZ = Math.abs(uz) * hw + Math.abs(ux) * hd;
  const around = { x0: x - reachX, x1: x + reachX, z0: z - reachZ, z1: z + reachZ };
  return { kind, top, x, z, r: 0, hw, hd, ux, uz, ...around };
}

export function roundCollider(kind: ColliderKind, x: number, z: number, r: number, top = TALL): Collider {
  return { kind, top, x, z, r, hw: r, hd: r, ux: 1, uz: 0, x0: x - r, x1: x + r, z0: z - r, z1: z + r };
}

/** How deep a circle is in something, and the shortest way out. Filled anew by each question, so nothing is made. */
export interface Overlap {
  depth: number;
  nx: number;
  nz: number;
}

/** Whether a circle at x, z overlaps something round. Fills `out` if so. */
export function overlapRound(
  s: Readonly<{ x: number; z: number; r: number }>,
  x: number,
  z: number,
  r: number,
  out: Overlap,
): boolean {
  const dx = x - s.x;
  const dz = z - s.z;
  const reach = r + s.r;
  const d2 = dx * dx + dz * dz;
  if (d2 >= reach * reach) return false;
  const d = Math.sqrt(d2);
  out.depth = reach - d;
  // From the very middle, any way out is as good as another.
  out.nx = d > 1e-6 ? dx / d : 1;
  out.nz = d > 1e-6 ? dz / d : 0;
  return true;
}

/** Whether a circle at x, z overlaps a collider, whatever its height. Fills `out` if so. */
export function overlap(c: Collider, x: number, z: number, r: number, out: Overlap): boolean {
  if (x <= c.x0 - r || x >= c.x1 + r || z <= c.z0 - r || z >= c.z1 + r) return false;
  if (c.r > 0) return overlapRound(c, x, z, r, out);
  // Along the box's own length and depth.
  const dx = x - c.x;
  const dz = z - c.z;
  const along = dx * c.ux + dz * c.uz;
  const across = dz * c.ux - dx * c.uz;
  const outA = along - Math.min(c.hw, Math.max(-c.hw, along));
  const outB = across - Math.min(c.hd, Math.max(-c.hd, across));
  const d2 = outA * outA + outB * outB;
  if (d2 >= r * r) return false;
  let a = 0;
  let b = 0;
  if (d2 > 1e-12) {
    const d = Math.sqrt(d2);
    out.depth = r - d;
    a = outA / d;
    b = outB / d;
  } else {
    // The middle of the circle is inside: leave by the nearest side.
    const sideA = c.hw - Math.abs(along);
    const sideB = c.hd - Math.abs(across);
    out.depth = r + Math.min(sideA, sideB);
    if (sideA < sideB) a = Math.sign(along) || 1;
    else b = Math.sign(across) || 1;
  }
  out.nx = a * c.ux - b * c.uz;
  out.nz = a * c.uz + b * c.ux;
  return true;
}
