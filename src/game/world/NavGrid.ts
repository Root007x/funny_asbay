import type { Point } from '../core/math';
import type { Box } from './types';

/** Side of one cell. */
export const CELL = 0.5;
/** A spot this close to a clear cell needs no moving. */
const CLOSE_ENOUGH = 0.36;

/**
 * Where one can walk, as a grid of cells. It is made once from a question about the ground, not from anything drawn, and
 * knows only what never moves.
 */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly walled: Uint8Array;

  constructor(
    readonly bounds: Box,
    /** Whether a person has no room at x, z. */
    solid: (x: number, z: number) => boolean,
  ) {
    this.cols = Math.round((bounds.x1 - bounds.x0) / CELL);
    this.rows = Math.round((bounds.z1 - bounds.z0) / CELL);
    this.walled = new Uint8Array(this.cols * this.rows);
    for (let c = 0; c < this.walled.length; c++) {
      const { x, z } = this.centreOf(c);
      if (solid(x, z)) this.walled[c] = 1;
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

  /** The same for a cell. */
  walledAt(cell: number): boolean {
    return cell < 0 || cell >= this.walled.length || this.walled[cell] === 1;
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

  /** Closes every corner that cannot be walked to from there, so that nobody is sent or put into one. */
  seal(from: Point): void {
    this.flowTo(from.x, from.z).forEach((steps, cell) => {
      if (steps < 0) this.walled[cell] = 1;
    });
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
