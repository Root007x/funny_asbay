import type { HidingConfig } from '../config/hiding';
import type { MovementConfig } from '../config/npcMovement';
import type { HidingManner } from '../config/npcPersonality';
import { clamp, type Point } from '../core/math';
import type { Rng } from '../core/random';
import { PLAYER_HEIGHT } from '../player/movement';
import type { CoverRegistry, HidingPlace } from '../world/cover/CoverRegistry';
import { shieldOf } from '../world/cover/shield';
import type { EscapePlanner } from './EscapePlanner';
import type { LineOfSight } from './LineOfSight';
import { PLAYER_CHEST, type PlayerPlace } from './NpcSenses';

/** Where the player looks from. */
const PLAYER_EYES = PLAYER_HEIGHT * 0.83;
/** Units a second at which the player comes, for who is there first. */
const PLAYER_PACE = 8.4;
/** Seconds of a head start that count in full. */
const HEAD_START = 3;
/** Farther than this from the player is no better. */
const FAR = 20;
/** A place this near to the end of its cover is one to look out from. */
const NEAR_END = 2;
/** Two people are at least this far apart. */
const ROOM = 1;

export interface HidingRequest {
  from: Readonly<Point & { yaw: number }>;
  threat: Readonly<PlayerPlace>;
  others: readonly Readonly<Point>[];
  /** Not this one: they have just had to give it up. */
  except: HidingPlace | null;
  manner: Readonly<HidingManner>;
  movement: Readonly<MovementConfig>;
  random: Rng;
  /** What of somebody who crouches must not be seen, in units above the ground, the highest first. */
  heights: readonly number[];
}

/** A place that was considered, and how good it seemed. */
export interface RankedPlace {
  readonly place: HidingPlace;
  readonly value: number;
}

export interface HidingChoice {
  /** null: running on is better. */
  readonly best: RankedPlace | null;
  /** Everything that was weighed, the best first. For the debug view. */
  readonly ranking: readonly RankedPlace[];
}

const NOTHING: HidingChoice = Object.freeze({ best: null, ranking: [] });
const distance = (a: Readonly<Point>, b: Readonly<Point>) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Chooses a hiding place for somebody. One is enough for everybody. It asks the cheap questions first: who is near and
 * free, then what lies behind the cover as seen from the player, then once for all ways, and only for the best few a
 * ray. It reserves nothing.
 */
export class HidingPlanner {
  /** How often anybody asked, and how often that led to a search for ways. For looking at what it costs. */
  asked = 0;
  searched = 0;
  private readonly near: HidingPlace[] = [];

  constructor(
    private readonly covers: CoverRegistry,
    private readonly ways: EscapePlanner,
    private readonly sight: LineOfSight,
    private readonly config: Readonly<HidingConfig>,
  ) {}

  choose(request: HidingRequest): HidingChoice {
    const { from, threat, manner, others, movement, random } = request;
    const { lead, playerGap, shield } = this.config;
    this.asked++;
    if (distance(from, threat) < lead) return NOTHING;
    const { near } = this;
    near.length = 0;
    this.covers.eachNear(from, manner.reach, (place) => {
      if (place === request.except || distance(place, threat) < playerGap) return;
      // Somebody just happens to stand there.
      if (others.some((o) => distance(o, place) < ROOM)) return;
      if (shieldOf(place.cover.outline, place, threat) >= shield) near.push(place);
    });
    if (!near.length) return NOTHING;

    this.searched++;
    const ways = this.ways.reachable({ from, threat, others, trouble: null, config: movement, random }, manner.reach);
    const ranking: RankedPlace[] = [];
    for (const place of near) {
      const walk = ways.walkTo(ways.nav.cellOf(place.door.x, place.door.z));
      // One draw for each, reachable or not, so that a closed way does not change everything after it.
      const chance = random();
      if (walk >= 0) ranking.push({ place, value: this.valueOf(place, walk, chance, request) });
    }
    ranking.sort((a, b) => b.value - a.value);
    const good = ranking.filter(({ value }) => value >= manner.picky).slice(0, this.config.rays);
    return { best: good.find(({ place }) => this.isHidden(place, request)) ?? null, ranking };
  }

  /** Whether the player, where they are now, could not see anybody who crouches there. */
  isHidden(place: HidingPlace, { threat, heights }: Pick<HidingRequest, 'threat' | 'heights'>): boolean {
    const { x, z } = threat;
    const hidden = (from: number, height: number) =>
      !this.sight.clear({ x, y: threat.y + from, z }, { x: place.x, y: place.y + height, z: place.z });
    // Over the cover from their eyes, and past and under it from the chest, which is where the senses look.
    return hidden(PLAYER_EYES, heights[0]) && heights.every((height) => hidden(PLAYER_CHEST, height));
  }

  private valueOf(place: HidingPlace, walk: number, chance: number, request: HidingRequest): number {
    const { from, threat, manner, movement } = request;
    const { weights, playerGap, shield } = this.config;
    const away = distance(place, threat);
    // 1 straight away from the player, -1 straight toward them.
    const [dx, dz, px, pz] = [place.x - from.x, place.z - from.z, from.x - threat.x, from.z - threat.z];
    const onward = (dx * px + dz * pz) / Math.max(Math.hypot(dx, dz) * Math.hypot(px, pz), 1e-6);
    const early = away / PLAYER_PACE - walk / movement.topSpeed;
    const hidden = shieldOf(place.cover.outline, place, threat);
    let value = (0.5 - walk / manner.reach) * manner.near * weights.walk;
    value += clamp((away - playerGap) / (FAR - playerGap), 0, 1) * weights.away;
    value += onward * weights.onward;
    value += ((hidden - shield) / Math.max(1 - shield, 1e-6)) * weights.shield;
    value += clamp(early / HEAD_START, -1, 1) * weights.race;
    value += clamp(1 - place.edge / NEAR_END, 0, 1) * manner.open * weights.view;
    value += chance * weights.whim;
    if (place.cover.places.some((p) => this.covers.userOf(p) !== null)) value -= weights.crowd;
    return value;
  }
}
