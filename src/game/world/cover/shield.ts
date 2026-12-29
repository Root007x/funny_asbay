import type { Point } from '../../core/math';
import type { Collider } from '../collision/colliders';

/** The outline of something as seen from above. */
export type Footprint = Pick<Collider, 'x' | 'z' | 'hw' | 'hd' | 'ux' | 'uz'>;

/** Half the width of somebody who crouches. */
const HALF_BODY = 0.38;
/** A line that only grazes a corner is not stopped by it. */
const GRAZE = 0.12;

/** How much of the straight line from a to b lies inside an outline, in units. */
export function lengthInside({ x, z, hw, hd, ux, uz }: Footprint, a: Readonly<Point>, b: Readonly<Point>): number {
  // Along the length and the depth of the box.
  const [ax, az, dx, dz] = [a.x - x, a.z - z, b.x - a.x, b.z - a.z];
  let [from, to] = [0, 1];
  for (let side = 0; side < 2; side++) {
    const [start, way, half] = side
      ? [az * ux - ax * uz, dz * ux - dx * uz, hd]
      : [ax * ux + az * uz, dx * ux + dz * uz, hw];
    if (Math.abs(way) < 1e-9) {
      if (Math.abs(start) > half) return 0;
      continue;
    }
    const [one, other] = [(-half - start) / way, (half - start) / way];
    from = Math.max(from, Math.min(one, other));
    to = Math.min(to, Math.max(one, other));
  }
  return Math.max(0, to - from) * Math.hypot(dx, dz);
}

/**
 * How well an outline hides somebody at a place from a viewer: 0 not at all, 1 both shoulders and the middle. It knows
 * nothing of heights and holes, but costs next to nothing; a ray has the last word.
 */
export function shieldOf(outline: Footprint, place: Readonly<Point>, viewer: Readonly<Point>): number {
  const [dx, dz] = [place.x - viewer.x, place.z - viewer.z];
  const distance = Math.hypot(dx, dz);
  if (distance < 1e-6) return 0;
  const [sx, sz] = [(-dz / distance) * HALF_BODY, (dx / distance) * HALF_BODY];
  let hidden = 0;
  for (const k of [-1, 0, 1])
    if (lengthInside(outline, viewer, { x: place.x + sx * k, z: place.z + sz * k }) > GRAZE) hidden++;
  return hidden / 3;
}
