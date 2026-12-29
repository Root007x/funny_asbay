import type { Point } from '../core/math';
import type { CollisionWorld } from '../world/collision/CollisionWorld';

/**
 * The parts of a direction. Each adds its own to a sum, by its weight; where the sum points is where to go. None of
 * them keeps anything or makes any garbage, so whoever moves may use the ones they like.
 */

/** A little less than a body, so that walking along a wall is not walking into it. */
const FEEL = 0.45;
/** Between two looks along a feeler. */
const BIT = 0.4;
const TINY = 1e-6;

/** Adds the direction from one place to another. Between two that are the same there is none. */
function add(sum: Point, weight: number, from: Readonly<Point>, to: Readonly<Point>): void {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const length = Math.hypot(dx, dz);
  if (length < TINY) return;
  sum.x += (dx / length) * weight;
  sum.z += (dz / length) * weight;
}

/** To a place. */
export const seek = add;

/** Away from a threat that is nearer than `within`: with full weight beside it, with none at the end. */
export function flee(sum: Point, weight: number, from: Readonly<Point>, threat: Readonly<Point>, within: number): void {
  const distance = Math.hypot(threat.x - from.x, threat.z - from.z);
  if (distance < within) add(sum, weight * (1 - distance / within), threat, from);
}

/** Away from everybody who is nearer than `room`. */
export function separate(
  sum: Point,
  weight: number,
  from: Readonly<Point>,
  others: readonly Readonly<Point>[],
  room: number,
): void {
  for (const other of others) flee(sum, weight, from, other, room);
}

/** To one side of a heading. sway: from -1, all to the right, to 1, all to the left. */
export function wander(sum: Point, weight: number, heading: number, sway: number): void {
  sum.x += Math.cos(heading) * sway * weight;
  sum.z -= Math.sin(heading) * sway * weight;
}

/** How free it is on three sides, from 0, blocked, to 1, free as far as one looks. */
export interface Feelers {
  left: number;
  ahead: number;
  right: number;
}

/** To the freer side. side: 1 for left or -1 for right, where both are the same. */
export function avoid(sum: Point, weight: number, heading: number, feelers: Readonly<Feelers>, side: 1 | -1): void {
  const { left, ahead, right } = feelers;
  const sideways = left - right;
  const turn = Math.abs(sideways) > 0.15 ? Math.sign(sideways) : side;
  const push = sideways * 0.5 + turn * (1 - ahead);
  if (push) wander(sum, weight, heading, push);
}

/** How far one can go in a direction before touching anything, moving things included; at most `length`. */
export function clearAhead(collision: CollisionWorld, from: Readonly<Point>, heading: number, length: number): number {
  const [dx, dz] = [Math.sin(heading), Math.cos(heading)];
  let clear = 0;
  for (let at = BIT; clear < length; at += BIT) {
    const next = Math.min(at, length);
    if (collision.depthAt(from.x + dx * next, from.z + dz * next, FEEL) > 0) break;
    clear = next;
  }
  return clear;
}
