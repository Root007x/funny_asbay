import type { MovementConfig } from '../config/npcMovement';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import type { CollisionWorld } from '../world/collision/CollisionWorld';
import type { NavGrid } from '../world/NavGrid';
import { WayFinder } from '../world/WayFinder';
import type { NpcOrder } from './types';

/** The room a body needs. */
const RADIUS = 0.5;
/**
 * Ways keep this far from the player, but whoever is nearer already only so much of the distance they have. The later
 * lines are for those who have no other way out.
 */
const BERTHS = [
  { most: 4, share: 0.75 },
  { most: 2, share: 0.55 },
  { most: 1.3, share: 0.35 },
] as const;
/** Farther away than this from the player, nobody tries to get past them. */
const DESPERATE = 6;
/** A place is no escape unless it is this much farther from the player. */
const GAIN = 1;
/** Kept from where they got stuck. */
const TROUBLE = 1.5;
/** Places this near to others count less. */
const CROWDED = 2.5;
/** How much it counts not to turn round. */
const KEEP_ON = 0.35;
const CROWD_COST = 0.4;
/** Every part of the town is within this walk. */
const ANYWHERE = 400;
/** Nobody goes farther than this to a place where they have to be careful. A little more than any `reach` to hide. */
const WARY_REACH = 45;
/** Whoever is told a target and is careful must get this near to it. */
const AT_IT = 0.8;

export interface EscapeRequest {
  from: Readonly<Point & { yaw: number }>;
  /** The player, or null. */
  threat: Readonly<Point> | null;
  /** Where the others are. */
  others: readonly Readonly<Point>[];
  /** Where they got stuck a moment ago. */
  trouble: Readonly<Point> | null;
  /** A place or a direction that somebody asked for. */
  order: Pick<NpcOrder, 'target' | 'direction' | 'wary'>;
  config: Readonly<MovementConfig>;
  random: Rng;
}

export interface EscapePlan {
  /** Where to. */
  readonly to: Readonly<Point>;
  /** The corners on the way, and `to` at the end. */
  readonly way: readonly Readonly<Point>[];
  /** Close past the player, for want of anything better. */
  readonly desperate: boolean;
}

/**
 * Works out where to run and which way. One is enough for everybody. It compares a few places that can be walked to
 * from where somebody is, so what it finds never lies behind a wall, outside the world or beyond the player.
 */
export class EscapePlanner {
  /** How often anybody asked. For looking at what it costs. */
  asked = 0;
  private readonly finder: WayFinder;
  private readonly collision: CollisionWorld;

  constructor({ collision, nav }: { collision: CollisionWorld; nav: NavGrid }) {
    this.collision = collision;
    this.finder = new WayFinder(nav);
  }

  /** null: there is nowhere better to be. */
  plan(request: EscapeRequest): EscapePlan | null {
    this.asked++;
    const { from, threat, order, config } = request;
    if (order.target) return this.wayTo(order.target, request);
    if (!threat && !order.direction) return null;
    const away = threat ? Math.hypot(threat.x - from.x, threat.z - from.z) : Infinity;
    let corner: EscapePlan | null = null;
    for (const [i, { most, share }] of BERTHS.entries()) {
      if (i && away > DESPERATE) break;
      const count = this.finder.explore(from, config.reachMax, this.closedFor(request, Math.min(most, away * share)));
      const cell = this.choose(count, request);
      if (cell < 0) continue;
      const plan = this.planTo(cell, i > 0);
      // With the player this close, the end of a dead end is only for when there is no way past them.
      if (this.finder.walkTo(cell) >= config.reachMin) return plan;
      corner ??= plan;
    }
    return corner;
  }

  /**
   * Looks at everything within a walk of somebody that keeps clear of the player. The result tells how far each square
   * is; it counts until anybody asks this planner for anything else.
   */
  reachable(request: Omit<EscapeRequest, 'order'>, reach: number): WayFinder {
    this.finder.explore(request.from, reach, this.closedFor(request, this.berth(request)));
    return this.finder;
  }

  /** Whether the straight line between two places is free of everything, for people who are on their way. */
  straight(a: Readonly<Point>, b: Readonly<Point>): boolean {
    return this.finder.straight(a, b) && !this.collision.dynamic.some((s) => distanceToLine(s, a, b) < s.r + RADIUS);
  }

  /** How far from the player a careful way stays. */
  private berth({ from, threat }: Pick<EscapeRequest, 'from' | 'threat'>): number {
    const { most, share } = BERTHS[0];
    return threat ? Math.min(most, Math.hypot(threat.x - from.x, threat.z - from.z) * share) : 0;
  }

  private planTo(cell: number, desperate: boolean): EscapePlan {
    const way = this.finder.wayTo(cell);
    return { to: way[way.length - 1], way, desperate };
  }

  /** The way to one place, or to the nearest one that can be walked to. */
  private wayTo(target: Readonly<Point>, request: EscapeRequest): EscapePlan | null {
    const { finder } = this;
    const { wary } = request.order;
    const berth = wary ? this.berth(request) : 0;
    const count = finder.explore(request.from, wary ? WARY_REACH : ANYWHERE, this.closedFor(request, berth));
    let best = -1;
    let least = Infinity;
    for (let i = 0; i < count; i++) {
      const { x, z } = finder.nav.centreOf(finder.cell(i));
      const distance = Math.hypot(x - target.x, z - target.z);
      if (distance < least) [best, least] = [finder.cell(i), distance];
    }
    if (best < 0 || (wary && least > AT_IT)) return null;
    return this.planTo(best, false);
  }

  /** Compares some of the places that were found. -1: none is an escape. */
  private choose(count: number, { from, threat, others, order, config, random }: EscapeRequest): number {
    const { finder } = this;
    const { reachMin, reachMax, straightness, whim, candidates } = config;
    if (!count) return -1;
    const first = finder.firstAtLeast(reachMin);
    // In a corner, whatever there is.
    const start = first < count ? first : Math.floor(count / 2);
    const before = threat ? Math.hypot(threat.x - from.x, threat.z - from.z) : 0;
    const wanted = order.direction ?? (threat && { x: from.x - threat.x, z: from.z - threat.z });
    const heading = wanted && Math.hypot(wanted.x, wanted.z) > 1e-6 ? Math.atan2(wanted.x, wanted.z) : from.yaw;
    let best = -1;
    let most = -Infinity;
    for (let i = 0; i < candidates; i++) {
      const cell = finder.cell(start + Math.floor(random() * (count - start)));
      const chance = random();
      const { x, z } = finder.nav.centreOf(cell);
      const gain = threat ? Math.hypot(threat.x - x, threat.z - z) - before : reachMin;
      if (gain < GAIN) continue;
      const angle = Math.atan2(x - from.x, z - from.z);
      let value = gain / reachMax + chance * whim;
      value += Math.cos(angle - heading) * straightness + Math.cos(angle - from.yaw) * KEEP_ON;
      for (const o of others) if (Math.hypot(o.x - x, o.z - z) < CROWDED) value -= CROWD_COST;
      if (value > most) [best, most] = [cell, value];
    }
    return best;
  }

  /** What is closed besides walls: the ground round the player, round where they got stuck, and what moves. */
  private closedFor(
    { threat, trouble }: Pick<EscapeRequest, 'threat' | 'trouble'>,
    berth: number,
  ): (x: number, z: number) => boolean {
    const { dynamic } = this.collision;
    return (x, z) => {
      if (threat && Math.hypot(threat.x - x, threat.z - z) < berth) return true;
      if (trouble && Math.hypot(trouble.x - x, trouble.z - z) < TROUBLE) return true;
      for (const s of dynamic) if (Math.hypot(s.x - x, s.z - z) < s.r + RADIUS) return true;
      return false;
    };
  }
}

/** How far a point is from the line between two others. */
export function distanceToLine({ x, z }: Readonly<Point>, a: Readonly<Point>, b: Readonly<Point>): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const along = ((x - a.x) * dx + (z - a.z) * dz) / Math.max(dx * dx + dz * dz, 1e-9);
  const k = Math.min(1, Math.max(0, along));
  return Math.hypot(a.x + dx * k - x, a.z + dz * k - z);
}
