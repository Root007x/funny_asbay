import type { Solid } from '../types';
import type { CoverRegistry } from './CoverRegistry';
import { coverRound, type CoverSource } from './findCovers';

/** Round things smaller than this hide nobody. */
const LARGE = 1.1;
/** Something must have stood still for so many seconds, and gone no farther than this, to count as parked. */
const PARKED = 0.6;
const STILL = 0.05;

interface Visitor {
  x: number;
  z: number;
  still: number;
  /** Takes the cover away again, while it is one. */
  leave: (() => boolean) | null;
}

/**
 * Makes covers of the large things that a random event brings, for as long as they stand still. As soon as one drives
 * off or is gone its cover is gone too, and whoever hid behind it notices.
 */
export class VisitingCovers {
  private readonly visitors = new Map<Solid, Visitor>();
  private count = 0;

  constructor(
    private readonly covers: CoverRegistry,
    private readonly source: CoverSource,
  ) {}

  /** Call it in every step with everything that is there now. */
  update(dt: number, solids: readonly Solid[]): void {
    for (const [solid, visitor] of this.visitors) {
      if (solids.includes(solid)) continue;
      visitor.leave?.();
      this.visitors.delete(solid);
    }
    for (const solid of solids) {
      if (solid.r < LARGE) continue;
      const { x, z } = solid;
      const visitor = this.visitors.get(solid);
      if (!visitor) this.visitors.set(solid, { x, z, still: 0, leave: null });
      else if (Math.hypot(x - visitor.x, z - visitor.z) > STILL) {
        visitor.leave?.();
        Object.assign(visitor, { x, z, still: 0, leave: null });
      } else if (!visitor.leave) this.wait(visitor, solid, dt);
    }
  }

  private wait(visitor: Visitor, solid: Solid, dt: number): void {
    const before = visitor.still;
    visitor.still += dt;
    // Asked once: if there is no room round it now, there will be none later.
    if (before >= PARKED || visitor.still < PARKED) return;
    const cover = coverRound(`visitor-${++this.count}`, solid, this.source);
    if (cover) visitor.leave = this.covers.add(cover);
  }
}
