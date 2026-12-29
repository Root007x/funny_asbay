import type { NpcAiConfig } from '../config/npcAi';
import type { PopulationConfig } from '../config/population';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import type { CollisionWorld } from '../world/collision/CollisionWorld';
import { CELL, type NavGrid } from '../world/NavGrid';
import type { SpawnZone } from '../world/spawnZones';

/** The free room round a person: a little more than a body, so that nobody stands with their nose at a wall. */
export const ROOM = 0.7;
/** Kept from hiding places and the like, which belong to the chase. */
const CLEAR = 1.3;
/** People look up to this far to either side of where their zone faces. */
const TURN = 1.1;
/** Points looked at for a whole route. */
const LEG_TRIES = 24;
/** Between two looks along a leg. */
const BIT = 0.3;

/** Where somebody appears, standing on the ground. */
export interface SpawnPlace extends Point {
  readonly y: number;
  readonly yaw: number;
  /** The name of the zone. */
  readonly zone: string;
}

export interface PlaceRequest {
  player: Point;
  /** Everybody who is out already, whoever they belong to. */
  others: readonly Point[];
  /** How many of the population each zone holds. */
  standing: ReadonlyMap<string, number>;
  /** Only places for which this is true, or null for any. */
  unseen: ((at: Point) => boolean) | null;
}

/** How often a place was refused, and why. */
export interface Misses {
  /** No zone is near enough and has room. */
  zones: number;
  /** Too near to the player, or too far away. */
  player: number;
  /** Too near to somebody else. */
  people: number;
  /** The player might see it. */
  seen: number;
  /** Something is in the way there. */
  solid: number;
}

/** What the places are checked against. */
export interface Ground {
  collision: CollisionWorld;
  nav: NavGrid;
}

/** A zone, and those of its squares that have room for a person. */
interface Prepared {
  readonly zone: SpawnZone;
  readonly squares: readonly Point[];
}

/** One of them by chance, each as likely as its weight says, or null if none has any. */
export function pickWeighted<T>(list: readonly T[], weight: (item: T) => number, random: Rng): T | null {
  let left = random() * list.reduce((sum, item) => sum + weight(item), 0);
  let last: T | null = null;
  for (const item of list) {
    const w = weight(item);
    if (w <= 0) continue;
    last = item;
    left -= w;
    if (left < 0) break;
  }
  return last;
}

/** How far a point is from the nearest and from the farthest part of a zone. */
function range({ x0, x1, z0, z1 }: SpawnZone, { x, z }: Point): [near: number, far: number] {
  const near = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  const far = Math.hypot(Math.max(x - x0, x1 - x), Math.max(z - z0, z1 - z));
  return [near, far];
}

/**
 * Finds places for people to appear. The free squares of each zone are worked out once, from the same collision shapes
 * and the same grid that everybody walks by, so there is never a guess about where the ground is.
 */
export class SpawnPlaces {
  private readonly prepared: readonly Prepared[];

  constructor(
    zones: readonly SpawnZone[],
    readonly ground: Ground,
    /** What must stay free, such as hiding places. */
    private readonly keepClear: readonly Point[],
  ) {
    this.prepared = zones.map((zone) => ({ zone, squares: this.squaresOf(zone) }));
  }

  /** The zones without a single free square. They are never chosen; there should be none. */
  get useless(): string[] {
    return this.prepared.filter(({ squares }) => !squares.length).map(({ zone }) => zone.name);
  }

  /** The middles of the free squares of each zone, for looking at them. */
  get squares(): readonly { zone: SpawnZone; squares: readonly Point[] }[] {
    return this.prepared;
  }

  /** Tries as often as the settings allow. The same chances give the same place. */
  find(
    request: PlaceRequest,
    config: PopulationConfig,
    random: Rng,
  ): { place: SpawnPlace; misses: Misses } | { place: null; misses: Misses } {
    const { player, others, standing, unseen } = request;
    const { attempts, gap, playerGap, reach } = config;
    const misses: Misses = { zones: 0, player: 0, people: 0, seen: 0, solid: 0 };
    const open = this.prepared.filter(({ zone, squares }) => {
      const [near, far] = range(zone, player);
      return squares.length && (standing.get(zone.name) ?? 0) < zone.most && near <= reach && far >= playerGap;
    });
    // Somebody standing there makes a zone less likely.
    const weight = ({ zone }: Prepared) => zone.weight / (1 + (standing.get(zone.name) ?? 0));

    for (let i = 0; i < attempts; i++) {
      const chosen = pickWeighted(open, weight, random);
      if (!chosen) {
        misses.zones++;
        break;
      }
      const { zone, squares } = chosen;
      const square = squares[Math.floor(random() * squares.length)];
      // Anywhere in the square, but not outside its zone.
      const x = Math.min(zone.x1, Math.max(zone.x0, square.x + (random() - 0.5) * CELL));
      const z = Math.min(zone.z1, Math.max(zone.z0, square.z + (random() - 0.5) * CELL));
      const at = { x, z };
      const away = Math.hypot(x - player.x, z - player.z);
      if (away < playerGap || away > reach) misses.player++;
      else if (others.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) misses.people++;
      else if (unseen && !unseen(at)) misses.seen++;
      else if (!this.free(at) || this.ground.collision.depthAt(x, z, ROOM) > 0) misses.solid++;
      else {
        const y = this.ground.collision.floorAt(x, z);
        return { place: { x, y, z, yaw: zone.yaw + (random() * 2 - 1) * TURN, zone: zone.name }, misses };
      }
    }
    return { place: null, misses };
  }

  /**
   * Points to walk between within a zone, beginning at a place, each in a straight line and with free ground from the
   * last. Fewer than two where there is no room for that. Whoever is outside their zone goes to the one next to them.
   */
  route(from: SpawnPlace, { patrolStops, legMin, legMax }: NpcAiConfig, random: Rng): Point[] {
    const stops: Point[] = [{ x: from.x, z: from.z }];
    const own = this.prepared.find(({ zone }) => zone.name === from.zone);
    const home = own && range(own.zone, from)[0] <= 0 ? own : this.nearest(from);
    const squares = home?.squares ?? [];
    for (let i = 0; i < LEG_TRIES && squares.length && stops.length <= patrolStops; i++) {
      const last = stops[stops.length - 1];
      const next = squares[Math.floor(random() * squares.length)];
      const leg = Math.hypot(next.x - last.x, next.z - last.z);
      if (leg >= legMin && leg <= legMax && this.freeBetween(last, next, leg)) stops.push(next);
    }
    return stops;
  }

  private nearest(at: Point): Prepared | undefined {
    const away = ({ zone }: Prepared) => range(zone, at)[0];
    return this.prepared.reduce<Prepared | undefined>(
      (best, p) => (best && away(best) <= away(p) ? best : p),
      undefined,
    );
  }

  private freeBetween(a: Point, b: Point, length: number): boolean {
    const bits = Math.ceil(length / BIT);
    for (let i = 1; i < bits; i++) {
      const k = i / bits;
      if (!this.free({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })) return false;
    }
    return true;
  }

  private squaresOf({ x0, x1, z0, z1 }: SpawnZone): Point[] {
    const { nav } = this.ground;
    const squares: Point[] = [];
    for (let cell = 0; cell < nav.cols * nav.rows; cell++) {
      const at = nav.centreOf(cell);
      if (at.x >= x0 && at.x <= x1 && at.z >= z0 && at.z <= z1 && this.free(at)) squares.push(at);
    }
    return squares;
  }

  /** Whether nothing that never moves is in the way, and one can walk there. */
  private free(at: Point): boolean {
    const { collision, nav } = this.ground;
    return (
      !nav.blocked(at.x, at.z) &&
      !collision.solidAt(at.x, at.z, ROOM) &&
      this.keepClear.every((k) => Math.hypot(k.x - at.x, k.z - at.z) >= CLEAR)
    );
  }
}
