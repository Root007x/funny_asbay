import { clamp, type Point } from '../core/math';
import type { Box } from './types';

/** Side of one cell. */
export const CELL = 0.5;
/** Walls are thickened by half a person, so a clear cell is one a person can stand in. */
const MARGIN = 0.5;
/** A spot this close to a clear cell needs no moving. */
const CLOSE_ENOUGH = 0.36;

/** Where one can walk, as a grid of cells. */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly walled: Uint8Array;

  constructor(
    private readonly bounds: Box,
    boxes: readonly Box[],
  ) {
    this.cols = Math.round((bounds.x1 - bounds.x0) / CELL);
    this.rows = Math.round((bounds.z1 - bounds.z0) / CELL);
    this.walled = new Uint8Array(this.cols * this.rows);
    for (let c = 0; c < this.walled.length; c++) {
      const { x, z } = this.centreOf(c);
      const inWall = boxes.some(
        (b) => x > b.x0 - MARGIN && x < b.x1 + MARGIN && z > b.z0 - MARGIN && z < b.z1 + MARGIN,
      );
      if (inWall) this.walled[c] = 1;
    }
  }

  /** The cell at x, z, or -1 outside the street. */
  cellOf(x: number, z: number): number {
    const i = Math.floor((x - this.bounds.x0) / CELL);
    const j = Math.floor((z - this.bounds.z0) / CELL);
    return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? -1 : j * this.cols + i;
  }

  centreOf(cell: number): Point {
    return {
      x: this.bounds.x0 + ((cell % this.cols) + 0.5) * CELL,
      z: this.bounds.z0 + (Math.floor(cell / this.cols) + 0.5) * CELL,
    };
  }

  blocked(x: number, z: number): boolean {
    const c = this.cellOf(x, z);
    return c < 0 || this.walled[c] === 1;
  }

  /** Steps from every open cell to x, z, -1 where there is no way: a runner walks downhill to get there. */
  flowTo(x: number, z: number): Int32Array {
    const { cols, walled } = this;
    const steps = new Int32Array(cols * this.rows).fill(-1);
    const start = this.cellOf(x, z);
    if (start < 0) return steps;
    const queue = [start];
    steps[start] = 0;
    for (const c of queue) {
      const i = c % cols;
      for (const n of [i > 0 ? c - 1 : -1, i < cols - 1 ? c + 1 : -1, c - cols, c + cols]) {
        if (n < 0 || n >= steps.length || steps[n] >= 0 || walled[n]) continue;
        steps[n] = steps[c] + 1;
        queue.push(n);
      }
    }
    return steps;
  }

  /** Moves points that stand in a wall, or that cannot be walked to, onto the nearest reachable cell. */
  settle(points: Iterable<Point>, from: Point): void {
    const reach = this.flowTo(from.x, from.z);
    for (const p of points) {
      let best: Point | null = null;
      let distance = 9;
      reach.forEach((steps, cell) => {
        if (steps < 0) return;
        const at = this.centreOf(cell);
        const d = Math.hypot(at.x - p.x, at.z - p.z);
        if (d < distance) {
          distance = d;
          best = at;
        }
      });
      if (best && distance > CLOSE_ENOUGH) Object.assign(p, best as Point);
    }
  }
}

/** Pushes a circle of radius r out of round things, then walls, then back inside the street. */
export function resolveCollisions(
  o: Point,
  r: number,
  boxes: readonly Box[],
  solids: readonly { x: number; z: number; r: number }[],
  bounds: Box,
): void {
  for (const s of solids) {
    const dx = o.x - s.x;
    const dz = o.z - s.z;
    const d = Math.hypot(dx, dz);
    const reach = r + s.r;
    if (d < reach && d > 1e-4) {
      o.x = s.x + (dx / d) * reach;
      o.z = s.z + (dz / d) * reach;
    }
  }
  // Walls come after an event's things, so walls have the last word.
  for (const b of boxes) {
    const cx = clamp(o.x, b.x0, b.x1);
    const cz = clamp(o.z, b.z0, b.z1);
    const dx = o.x - cx;
    const dz = o.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      o.x = cx + (dx / d) * r;
      o.z = cz + (dz / d) * r;
      continue;
    }
    // The centre is inside the wall: leave by the nearest side.
    const sides = [o.x - b.x0, b.x1 - o.x, o.z - b.z0, b.z1 - o.z];
    const nearest = sides.indexOf(Math.min(...sides));
    if (nearest === 0) o.x = b.x0 - r;
    else if (nearest === 1) o.x = b.x1 + r;
    else if (nearest === 2) o.z = b.z0 - r;
    else o.z = b.z1 + r;
  }
  o.x = clamp(o.x, bounds.x0 + r, bounds.x1 - r);
  o.z = clamp(o.z, bounds.z0 + r, bounds.z1 - r);
}
