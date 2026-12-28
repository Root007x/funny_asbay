import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import { CELL, type NavGrid } from './NavGrid';

export interface OpenGroundOptions {
  /** Measure the walk from here instead of from the player. */
  from?: Point | null;
  min?: number;
  max?: number;
  /** Stay `gap` units away from these. */
  avoid?: readonly Point[];
  gap?: number;
}

/** Finds clear ground of half-size hw by hd, a walk of min to max units from the player (or from `from`). */
export function findOpenGround(
  nav: NavGrid,
  rand: Rng,
  player: Point,
  hw: number,
  hd: number,
  { from = null, min = 5, max = 12, avoid = [], gap = 0 }: OpenGroundOptions = {},
): Point {
  const start = from ?? player;
  const flow = nav.flowTo(start.x, start.z);
  let best: Point = { x: start.x, z: start.z };
  let bestCost = 1e9;
  for (let z = -5; z <= 9; z++) {
    for (let x = -34; x <= 34; x++) {
      const walk = flow[nav.cellOf(x, z)] * CELL;
      if (walk < 0) continue;
      let cost = rand() * 5 + Math.max(0, min - walk) * 4 + Math.max(0, walk - max) * 3;
      if (cost >= bestCost) continue;
      if (Math.abs(player.x - x) < hw + 1 && Math.abs(player.z - z) < hd + 1) cost += 8;
      for (const a of avoid) if (Math.hypot(a.x - x, a.z - z) < gap) cost += 40;
      // Things to the south only hide it from the camera, so they cost less than things in the way.
      for (let j = -hd; j <= hd + 2.5 && cost < bestCost; j += CELL) {
        for (let i = -hw; i <= hw; i += CELL) if (nav.blocked(x + i, z + j)) cost += j > hd ? 0.6 : 25;
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = { x, z };
      }
    }
  }
  return best;
}
