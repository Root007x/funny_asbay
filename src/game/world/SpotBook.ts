import type { Point } from '../core/math';

/**
 * A place in the street that one person at a time can use for something. Hiding is the only use so far; whatever comes
 * later, such as leaning on a counter or looking through a gap, can bring its own `use` and share the rest.
 */
export interface UsableSpot<Use extends string = string> extends Readonly<Point> {
  readonly id: string;
  readonly use: Use;
  /** The ground there. */
  readonly y: number;
  /** Which way somebody faces who uses it, as Three.js turns things about y. */
  readonly yaw: number;
  /** The middle of a free square of the NavGrid right beside it: ways end here, and the last step is straight. */
  readonly door: Readonly<Point>;
}

/** Who has which spot. Nobody has two, and no spot has two people. */
export class SpotBook {
  private readonly users = new Map<string, string>();
  private readonly spots = new Map<string, string>();

  get size(): number {
    return this.users.size;
  }

  /** Who has a spot, or null. */
  userOf(spot: Pick<UsableSpot, 'id'>): string | null {
    return this.users.get(spot.id) ?? null;
  }

  /** False, and nothing changes, if somebody has it or the person has another. */
  reserve(spot: Pick<UsableSpot, 'id'>, who: string): boolean {
    const has = this.spots.get(who);
    if (has !== undefined) return has === spot.id;
    if (this.users.has(spot.id)) return false;
    this.users.set(spot.id, who);
    this.spots.set(who, spot.id);
    return true;
  }

  /** Gives up whatever somebody has. False if that is nothing. */
  release(who: string): boolean {
    const spot = this.spots.get(who);
    if (spot === undefined) return false;
    this.spots.delete(who);
    return this.users.delete(spot);
  }

  /** Takes a spot away from whoever has it. */
  vacate(spot: Pick<UsableSpot, 'id'>): void {
    const who = this.users.get(spot.id);
    if (who !== undefined) this.release(who);
  }
}
