import type * as THREE from 'three';
import type { Box, Solid } from './types';

/** A box in space that the camera must not look through or enter. */
export interface ViewBox extends Box {
  y0: number;
  y1: number;
}

/** What may stand between the camera and the player. */
export interface ViewBlockers {
  boxes: readonly ViewBox[];
  /** The things of a random event, which come and go. */
  solids: readonly Solid[];
}

/** A shape blocks the view when its two longest sides are at least this long: a wall does, a pole does not. */
const LONG_SIDE = 1;
const SECOND_SIDE = 0.5;
/** Lower than this it is part of the ground. */
const LOWEST_TOP = 0.7;
/** Event things narrower than this never fill the view. */
const SOLID_RADIUS = 1;
/** Event things have no height of their own; this suits the van, the cars and the stages. */
export const SOLID_HEIGHT = 2.4;

/** The box of a shape that is large enough to block the view, or null. */
export function toViewBox({ min, max }: THREE.Box3): ViewBox | null {
  const sides = [max.x - min.x, max.y - min.y, max.z - min.z].sort((a, b) => b - a);
  if (sides[0] < LONG_SIDE || sides[1] < SECOND_SIDE || max.y < LOWEST_TOP) return null;
  return { x0: min.x, x1: max.x, y0: min.y, y1: max.y, z0: min.z, z1: max.z };
}

/** Drops the boxes that lie within another one, give or take a little: windows, doors and trims. */
export function withoutInnerBoxes(boxes: readonly ViewBox[]): ViewBox[] {
  const slack = 0.12;
  const within = (a: ViewBox, b: ViewBox) =>
    a.x0 >= b.x0 - slack &&
    a.x1 <= b.x1 + slack &&
    a.y0 >= b.y0 - slack &&
    a.y1 <= b.y1 + slack &&
    a.z0 >= b.z0 - slack &&
    a.z1 <= b.z1 + slack;
  const kept: ViewBox[] = [];
  const volume = (b: ViewBox) => (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0);
  for (const box of [...boxes].sort((a, b) => volume(b) - volume(a))) {
    if (!kept.some((larger) => within(box, larger))) kept.push(box);
  }
  return kept;
}

/** Higher than this off the ground, one can stand under it. */
const HEADROOM = 1.2;

/**
 * Collects the boxes within `reach` that can hide somebody at x, z. A roof or a tree over their head does not count:
 * every way out would lead through it, and the figure shows through as a shape anyway.
 */
export function gatherAround(
  boxes: readonly ViewBox[],
  into: ViewBox[],
  x: number,
  z: number,
  reach: number,
  margin: number,
  /** Gets what was left out for being overhead: the camera may look past it, but not stay in it. */
  overhead: ViewBox[] = [],
): void {
  into.length = overhead.length = 0;
  for (const b of boxes) {
    const away = Math.max(b.x0 - x, x - b.x1, b.z0 - z, z - b.z1);
    if (away > reach) continue;
    if (away < margin && b.y0 > HEADROOM) overhead.push(b);
    else into.push(b);
  }
}

/**
 * How far one can go from x, y, z along the unit direction dx, dy, dz before coming within `margin` of something,
 * and never more than `far`. Things that already surround the start do not count. It makes no garbage, and a few
 * hundred boxes cost a few microseconds, where a Raycaster would test every triangle of the street.
 */
export function clearDistance(
  { boxes, solids }: ViewBlockers,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  far: number,
  margin: number,
): number {
  let clear = far;
  for (const b of boxes) {
    let near = 0;
    let end = clear;
    // Along each axis: where the ray enters the slab between two sides, and where it leaves.
    if (dx !== 0) {
      const a = (b.x0 - margin - x) / dx;
      const c = (b.x1 + margin - x) / dx;
      near = Math.max(near, Math.min(a, c));
      end = Math.min(end, Math.max(a, c));
    } else if (x < b.x0 - margin || x > b.x1 + margin) continue;
    if (dy !== 0) {
      const a = (b.y0 - margin - y) / dy;
      const c = (b.y1 + margin - y) / dy;
      near = Math.max(near, Math.min(a, c));
      end = Math.min(end, Math.max(a, c));
    } else if (y < b.y0 - margin || y > b.y1 + margin) continue;
    if (dz !== 0) {
      const a = (b.z0 - margin - z) / dz;
      const c = (b.z1 + margin - z) / dz;
      near = Math.max(near, Math.min(a, c));
      end = Math.min(end, Math.max(a, c));
    } else if (z < b.z0 - margin || z > b.z1 + margin) continue;
    if (near > 0 && near <= end) clear = near;
  }
  // An event's things are upright cylinders.
  for (const { x: sx, z: sz, r } of solids) {
    if (r < SOLID_RADIUS) continue;
    const reach = r + margin;
    const ox = x - sx;
    const oz = z - sz;
    const a = dx * dx + dz * dz;
    const c = ox * ox + oz * oz - reach * reach;
    if (c <= 0 || a < 1e-9) continue;
    const half = ox * dx + oz * dz;
    const root = half * half - a * c;
    if (half >= 0 || root < 0) continue;
    const near = (-half - Math.sqrt(root)) / a;
    if (near < clear && y + dy * near < SOLID_HEIGHT + margin) clear = near;
  }
  return clear;
}

/** A point that may be moved. */
export interface Lens {
  x: number;
  y: number;
  z: number;
}

/**
 * Moves a lens that is on its way from `from` to `to` out of whatever it would enter, back through the side it came
 * in by, so that it slides along walls and over roofs. Changes `to`; returns whether something stood in its way
 * from the side.
 */
export function keepOutside({ boxes, solids }: ViewBlockers, from: Readonly<Lens>, to: Lens, margin: number): boolean {
  let stopped = false;
  // Twice, as leaving one thing may lead into the next.
  for (let pass = 0; pass < 2; pass++) {
    for (const b of boxes) {
      const x0 = b.x0 - margin;
      const x1 = b.x1 + margin;
      const y0 = b.y0 - margin;
      const y1 = b.y1 + margin;
      const z0 = b.z0 - margin;
      const z1 = b.z1 + margin;
      if (to.x <= x0 || to.x >= x1 || to.y <= y0 || to.y >= y1 || to.z <= z0 || to.z >= z1) continue;
      if (from.y >= y1) to.y = y1;
      else if (from.y <= y0) to.y = y0;
      else {
        // The nearest way out, but only through a side it was outside of, if there is one.
        const outX = from.x <= x0 || from.x >= x1;
        const outZ = from.z <= z0 || from.z >= z1;
        const nearX = (outX ? from.x <= x0 : to.x - x0 < x1 - to.x) ? x0 : x1;
        const nearZ = (outZ ? from.z <= z0 : to.z - z0 < z1 - to.z) ? z0 : z1;
        const alongX = outX === outZ ? Math.abs(nearX - to.x) < Math.abs(nearZ - to.z) : outX;
        if (alongX) to.x = nearX;
        else to.z = nearZ;
        stopped = true;
      }
    }
    for (const { x, z, r } of solids) {
      const reach = r + margin;
      const top = SOLID_HEIGHT + margin;
      const d = Math.hypot(to.x - x, to.z - z);
      if (r < SOLID_RADIUS || d >= reach || to.y >= top) continue;
      if (from.y >= top || d < 1e-6) to.y = top;
      else {
        to.x = x + ((to.x - x) / d) * reach;
        to.z = z + ((to.z - z) / d) * reach;
        stopped = true;
      }
    }
  }
  return stopped;
}
