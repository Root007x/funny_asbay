import type { Point } from '../../core/math';
import type { Box, Solid } from '../types';
import { overlap, overlapRound, type Collider, type Overlap } from './colliders';
import { SpatialGrid } from './SpatialGrid';

/** A paved piece of ground, or a step, that lies higher than the street. */
export interface Floor extends Box {
  y: number;
}

/** People step up and down this much without jumping. */
export const STEP_UP = 0.25;
/** Feet this far beyond an edge still stand on it. */
const FOOTING = 0.3;
/** Less than this is touching, not being inside. */
const SKIN = 1e-3;
/** Ways out are looked for this often; a corner between three things needs three. */
const TRIES = 8;
/** What has got into something, or has been pushed by it, comes out at most this far in one step: no jumps. */
const MOST_PUSH = 0.2;

/**
 * Everything one can bump into or stand on, as simple shapes seen from above. It knows no meshes, so whoever wants to
 * find a way through the town, now or later, needs only this.
 *
 * `reach` is the height up to which a person can step: whatever ends below it is no obstacle to them.
 */
export class CollisionWorld {
  /** What moves, comes and goes. Whoever owns it keeps it up to date; the game sets it at every step. */
  dynamic: readonly Solid[] = [];
  /** How many obstacles the last step looked at closely. For the debug view. */
  looked = 0;

  private readonly grid: SpatialGrid<Collider>;
  private readonly floorGrid: SpatialGrid<Floor>;
  // Filled anew by each question, so that none of them makes garbage.
  private readonly close: Collider[] = [];
  private readonly under: Floor[] = [];
  private readonly found: Overlap = { depth: 0, nx: 0, nz: 0 };
  private readonly worst: Overlap = { depth: 0, nx: 0, nz: 0 };
  private readonly probe: Point = { x: 0, z: 0 };

  constructor(
    /** What never moves. */
    readonly statics: readonly Collider[],
    readonly floors: readonly Floor[] = [],
  ) {
    this.grid = new SpatialGrid(statics);
    this.floorGrid = new SpatialGrid(floors);
  }

  /**
   * Moves a circle of radius r by dx, dz. It slides along whatever is in the way and never ends up inside, however far
   * it goes in one step. One that is inside already, as when something was put on top of it, is let out bit by bit.
   */
  move(o: Point, dx: number, dz: number, r: number, reach = STEP_UP): void {
    const far = Math.hypot(dx, dz);
    this.gather(o.x, o.z, r + far + MOST_PUSH, reach);
    if (this.deepest(o.x, o.z, r) && !this.letOut(o, r)) {
      this.wade(o, dx, dz, r);
      return;
    }
    // In bits shorter than half the circle, so nothing thin is jumped over.
    const bits = Math.max(1, Math.ceil(far / (r * 0.5)));
    for (let i = 0; i < bits; i++) {
      const { x, z } = o;
      o.x += dx / bits;
      o.z += dz / bits;
      if (this.pushOut(o, r, true)) continue;
      // A gap too narrow to go into.
      o.x = x;
      o.z = z;
      return;
    }
  }

  /** Whether a circle would touch something that never moves. */
  solidAt(x: number, z: number, r: number, reach = STEP_UP): boolean {
    this.gather(x, z, r, reach);
    for (const c of this.close) if (overlap(c, x, z, r, this.found)) return true;
    return false;
  }

  /** How deep a circle is in anything, moving things included; 0 when it is free. */
  depthAt(x: number, z: number, r: number, reach = STEP_UP): number {
    this.gather(x, z, r, reach);
    return this.deepest(x, z, r) ? this.worst.depth : 0;
  }

  /** The height of the ground for feet at x, z that can reach that high: paving, steps, and low things to stand on. */
  groundAt(x: number, z: number, reach = STEP_UP): number {
    let y = this.floorAt(x, z, reach);
    this.grid.near(x, z, FOOTING, this.close);
    for (const c of this.close) if (c.top <= reach && c.top > y && overlap(c, x, z, FOOTING, this.found)) y = c.top;
    return y;
  }

  /** The height of the paving alone. The street itself is at 0 and has no holes. */
  floorAt(x: number, z: number, reach = Infinity): number {
    let y = 0;
    this.floorGrid.near(x, z, 0, this.under);
    for (const f of this.under) if (f.y > y && f.y <= reach) y = f.y;
    return y;
  }

  /** Fills `into` with the obstacles within r of x, z that never move, for finding a way round them. */
  obstaclesNear(x: number, z: number, r: number, into: Collider[]): Collider[] {
    this.grid.near(x, z, r, into);
    return into;
  }

  // ---- Private

  /** Collects what a circle could touch, for the questions that follow. */
  private gather(x: number, z: number, r: number, reach: number): void {
    const { close } = this;
    this.grid.near(x, z, r, close);
    let kept = 0;
    for (const c of close) if (c.top > reach) close[kept++] = c;
    close.length = kept;
    this.looked = kept;
  }

  /** Finds what the circle is deepest in, and puts the way out in `worst`. */
  private deepest(x: number, z: number, r: number, movingToo = true): boolean {
    const { worst } = this;
    worst.depth = SKIN;
    for (const c of this.close) if (overlap(c, x, z, r, this.found)) this.noteFound();
    if (movingToo) for (const s of this.dynamic) if (overlapRound(s, x, z, r, this.found)) this.noteFound();
    return worst.depth > SKIN;
  }

  private noteFound(): void {
    const { found, worst } = this;
    if (found.depth <= worst.depth) return;
    worst.depth = found.depth;
    worst.nx = found.nx;
    worst.nz = found.nz;
  }

  /** Takes the circle out of everything, the deepest first. False if there is no room for it. */
  private pushOut(o: Point, r: number, movingToo: boolean): boolean {
    const { worst } = this;
    for (let i = 0; i < TRIES; i++) {
      if (!this.deepest(o.x, o.z, r, movingToo)) return true;
      o.x += worst.nx * worst.depth;
      o.z += worst.nz * worst.depth;
    }
    return !this.deepest(o.x, o.z, r, movingToo);
  }

  /** Brings a circle that is inside something a part of the way out. True once it is free. */
  private letOut(o: Point, r: number): boolean {
    const { probe } = this;
    probe.x = o.x;
    probe.z = o.z;
    // Between a wall and something that moves, the wall has the last word.
    if (!this.pushOut(probe, r, true)) this.pushOut(probe, r, false);
    const way = Math.hypot(probe.x - o.x, probe.z - o.z);
    const share = Math.min(1, MOST_PUSH / Math.max(way, 1e-9));
    o.x += (probe.x - o.x) * share;
    o.z += (probe.z - o.z) * share;
    return !this.deepest(o.x, o.z, r);
  }

  /** Still inside: it may go its own way as long as that leads no deeper. */
  private wade(o: Point, dx: number, dz: number, r: number): void {
    const before = this.deepest(o.x, o.z, r) ? this.worst.depth : 0;
    const after = this.deepest(o.x + dx, o.z + dz, r) ? this.worst.depth : 0;
    if (after > before) return;
    o.x += dx;
    o.z += dz;
  }
}
