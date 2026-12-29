import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EscapePlanner, type EscapeRequest } from '../../src/game/ai/EscapePlanner';
import { Escape } from '../../src/game/ai/Escape';
import { LineOfSight } from '../../src/game/ai/LineOfSight';
import { flee as fleeing } from '../../src/game/ai/states/flee';
import { NpcMover } from '../../src/game/ai/NpcMover';
import type { PlayerPlace } from '../../src/game/ai/NpcSenses';
import type { NpcOrder } from '../../src/game/ai/types';
import { avoid, clearAhead, flee, seek, separate, wander } from '../../src/game/ai/steering';
import { NPC_IDS } from '../../src/game/characters/npc/definitions';
import type { NpcAnimation } from '../../src/game/characters/npc/NpcAnimation';
import { NpcAssets } from '../../src/game/characters/npc/NpcAssets';
import type { NpcId } from '../../src/game/characters/npc/types';
import { npcAiConfig, type AiState, type NpcAiConfig } from '../../src/game/config/npcAi';
import { MOVEMENT_OF, movementConfig, NPC_MOVEMENT, type MovementConfig } from '../../src/game/config/npcMovement';
import { populationConfig } from '../../src/game/config/population';
import type { Point } from '../../src/game/core/math';
import { mulberry } from '../../src/game/core/random';
import { NpcFactory } from '../../src/game/population/NpcFactory';
import { NpcPopulation, type AiEvent } from '../../src/game/population/NpcPopulation';
import { SpawnPlaces } from '../../src/game/population/SpawnPlaces';
import type { StreetNpc } from '../../src/game/population/StreetNpc';
import { boxCollider } from '../../src/game/world/collision/colliders';
import { CollisionWorld } from '../../src/game/world/collision/CollisionWorld';
import { NavGrid } from '../../src/game/world/NavGrid';
import type { SpawnZone } from '../../src/game/world/spawnZones';
import { WayFinder } from '../../src/game/world/WayFinder';
import { readModels, TestLoader } from './npcModelFiles';

const DT = 1 / 60;
beforeAll(readModels);

const wall = (x0: number, x1: number, z0: number, z1: number) =>
  boxCollider('wall', (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);

/**
 * A square of 60 by 60 with a wall round it. In it: a house in the west, a lane 3 wide that is open at both ends in the
 * east, and in the north a yard whose only way out is to the south.
 */
const collision = new CollisionWorld(
  [
    ...[wall(-34, 34, -34, -30), wall(-34, 34, 30, 34), wall(-34, -30, -30, 30), wall(30, 34, -30, 30)],
    wall(-20, -10, -4, 4),
    ...[wall(14, 16, -10, 10), wall(19, 21, -10, 10)],
    ...[wall(-3, -2, -30, -20), wall(2, 3, -30, -20)],
    // A kerb on the pavement, low enough to step on from there but not from the street.
    boxCollider('furniture', 0, 25, 2, 2, 0, 0.3),
  ],
  [{ x0: -30, x1: 30, z0: 20, z1: 30, y: 0.15 }],
);
const nav = new NavGrid({ x0: -34, x1: 34, z0: -34, z1: 34 }, (x, z) => collision.solidAt(x, z, 0.5));
const ground = { collision, nav };
const LANE = { x: 17.5, z: 0 };
const YARD = { x: 0, z: -27 };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const SQUARE: SpawnZone[] = [{ name: 'square', x0: -28, x1: 28, z0: -28, z1: 28, most: 20, weight: 1, yaw: 0 }];

let player: PlayerPlace | null;
let events: AiEvent[];
const all: NpcPopulation[] = [];
beforeEach(() => {
  player = null;
  events = [];
});
afterEach(() => {
  all.splice(0).forEach((p) => p.dispose());
  collision.dynamic = [];
  vi.restoreAllMocks();
});

async function street(ai: Partial<NpcAiConfig> = {}) {
  const population = new NpcPopulation(
    {
      ...{ scene: new THREE.Scene(), others: () => [], sees: () => false, sight: new LineOfSight() },
      ...{ player: () => player ?? { x: 0, z: 0 }, target: () => player },
    },
    new NpcFactory(new NpcAssets(new TestLoader(), false), NPC_IDS, 0),
    new SpawnPlaces(SQUARE, ground, []),
    populationConfig({
      ...{ seed: 1, playerGap: 0, gap: 0, reach: 90, despawnAt: 99 },
      ...{ initial: 0, target: 0, minimum: 0, maximum: 14, perVariant: 9 },
    }),
    npcAiConfig({ patrol: false, ...ai }),
  );
  population.onState((e) => events.push(e));
  all.push(population);
  await population.initialize();
  const run = (seconds: number, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      population.update(DT);
      each?.();
    }
  };
  const put = (kind: NpcId, at: Point, yaw = 0) => {
    const npc = population.spawn(kind)!;
    const y = collision.floorAt(at.x, at.z);
    Object.assign(npc.body, { ...at, px: at.x, pz: at.z, y, py: y, yaw, pyaw: yaw });
    return npc;
  };
  /** Makes somebody flee now. */
  const scare = (npc: StreetNpc) => {
    run(0.2);
    if (npc.brain.state === 'IDLE') npc.brain.request('ALERT');
    run(0.2);
    if (npc.brain.state !== 'FLEE') npc.brain.request('FLEE');
    expect(npc.brain.state).toBe('FLEE');
  };
  return { population, run, put, scare };
}
const threat = (x: number, z: number): PlayerPlace => (player = { x, y: 0, z, yaw: 0 });

describe('the settings of movement', () => {
  it('differ for each character, as it suits them', () => {
    const of = (id: NpcId) => movementConfig(MOVEMENT_OF[id]);
    const by = (key: 'topSpeed' | 'acceleration') => NPC_IDS.map((id) => [of(id)[key], id] as const).sort((a, b) => a[0] - b[0]); // prettier-ignore
    expect([by('topSpeed')[0][1], by('topSpeed').at(-1)![1]]).toEqual(['lazy', 'runner']);
    expect([by('acceleration')[0][1], by('acceleration').at(-1)![1]]).toEqual(['lazy', 'runner']);
    expect(of('nervous').panicMax).toBeLessThan(of('overconfident').panicMin);
    expect(of('nervous').replanMax).toBeLessThan(of('lazy').replanMin);
    expect(of('confused').hesitate).toBeGreaterThan(0);
    expect(of('confused').straightness).toBeLessThan(NPC_MOVEMENT.straightness);
    expect(new Set(NPC_IDS.map((id) => of(id).weights.avoid)).size).toBeGreaterThan(1);
    expect(new Set(NPC_IDS.map((id) => of(id).weights.separation)).size).toBeGreaterThan(1);
  });

  it.each<[Partial<MovementConfig>, string]>([
    [{ topSpeed: -1 }, 'topSpeed is not above 0'],
    [{ thinkEvery: 0 }, 'thinkEvery is not above 0'],
    [{ hesitate: 2 }, 'hesitate is no chance'],
    [{ reachMin: 30 }, 'reachMin is above reachMax'],
    [{ panicMin: 9 }, 'panicMin is above panicMax'],
    [{ replanMin: 99 }, 'replanMin is above replanMax'],
    [{ weights: { ...NPC_MOVEMENT.weights, seek: NaN } }, 'the weight of seek is no amount'],
  ])('refuses %o', (changes, message) => {
    expect(() => movementConfig(changes)).toThrow(message);
    expect(() => npcAiConfig({ movementOf: { lazy: changes } })).toThrow(message);
  });
});

describe('finding a way', () => {
  const finder = new WayFinder(nav);
  /** The way from one place to another, or null. */
  const between = (from: Point, to: Point, reach = 90, closed?: (x: number, z: number) => boolean) => {
    finder.explore(from, reach, closed);
    const cell = nav.cellOf(to.x, to.z);
    return finder.walkTo(cell) < 0 ? null : finder.wayTo(cell);
  };

  it('goes round a house with few corners, and through nothing', () => {
    const from = { x: -15, z: 8 };
    const way = between(from, { x: -15, z: -8 })!;
    expect(way.length).toBeGreaterThan(1);
    expect(way.length).toBeLessThan(7);
    let last: Point = from;
    for (const next of way) {
      for (let k = 0; k <= 1; k += 0.02)
        expect(collision.solidAt(last.x + (next.x - last.x) * k, last.z + (next.z - last.z) * k, 0.3)).toBe(false);
      last = next;
    }
    expect(distance(last, { x: -15, z: -8 })).toBeLessThan(0.5);
  });

  it('is one line where nothing is in between', () => {
    expect(between({ x: 5, z: 15 }, { x: -8, z: 24 })).toHaveLength(1);
  });

  it('knows what is too far, closed or in a wall', () => {
    expect(between(YARD, { x: 10, z: -27 }, 5)).toBeNull();
    expect(between(YARD, { x: 10, z: -27 })).not.toBeNull();
    expect(between(YARD, { x: 10, z: -27 }, 90, (_, z) => Math.abs(z + 20) < 1)).toBeNull();
    expect(between(YARD, { x: -15, z: 0 })).toBeNull();
    expect(between(YARD, { x: 99, z: 0 })).toBeNull();
  });

  it('begins beside a wall that leaves no room in the grid, and finds nothing deep inside one', () => {
    expect(finder.explore({ x: -15, z: 4.4 }, 5)).toBeGreaterThan(20);
    expect(finder.explore({ x: -32.5, z: -32.5 }, 5)).toBe(0);
  });

  it('remembers nothing of the way before', () => {
    const count = finder.explore({ x: 5, z: 15 }, 6);
    finder.explore({ x: -25, z: -25 }, 9);
    expect(finder.walkTo(nav.cellOf(5, 15))).toBe(-1);
    expect(finder.explore({ x: 5, z: 15 }, 6)).toBe(count);
  });
});

describe('steering', () => {
  const sum = () => ({ x: 0, z: 0 });

  it('SEEK points to, FLEE away and more so the nearer', () => {
    const s = sum();
    seek(s, 2, { x: 0, z: 0 }, { x: 0, z: 9 });
    expect(s).toEqual({ x: 0, z: 2 });
    const [near, far, beyond] = [sum(), sum(), sum()];
    flee(near, 1, { x: 0, z: 0 }, { x: 2, z: 0 }, 10);
    flee(far, 1, { x: 0, z: 0 }, { x: 8, z: 0 }, 10);
    flee(beyond, 1, { x: 0, z: 0 }, { x: 11, z: 0 }, 10);
    expect(near.x).toBeLessThan(far.x);
    expect(far.x).toBeLessThan(0);
    expect(beyond.x).toBeCloseTo(0);
  });

  it('makes no nonsense of two people in the same place', () => {
    const s = sum();
    const here = { x: 3, z: 3 };
    seek(s, 1, here, here);
    flee(s, 1, here, here, 5);
    separate(s, 1, here, [here], 2);
    expect(Number.isFinite(s.x) && Number.isFinite(s.z)).toBe(true);
  });

  it('SEPARATION moves away from those who are near, and from nobody else', () => {
    const s = sum();
    separate(s, 1, { x: 0, z: 0 }, [{ x: 1, z: 0 }, { x: 0, z: 5 }], 2); // prettier-ignore
    expect(s.x).toBeLessThan(0);
    expect(s.z).toBeCloseTo(0);
  });

  it('WANDER goes to the side of the heading', () => {
    const s = sum();
    wander(s, 0.5, 0, 1);
    expect(s.x).toBeCloseTo(0.5);
    expect(s.z).toBeCloseTo(0);
  });

  it('AVOID turns to the side that is free, and to one side in front of a wall', () => {
    const [left, right, ahead] = [sum(), sum(), sum()];
    // Along +z: +x is to the left of somebody who looks there.
    avoid(left, 1, 0, { left: 0.2, ahead: 1, right: 1 }, 1);
    avoid(right, 1, 0, { left: 1, ahead: 1, right: 0.2 }, 1);
    avoid(ahead, 1, 0, { left: 0.5, ahead: 0.1, right: 0.5 }, -1);
    expect(left.x).toBeLessThan(0);
    expect(right.x).toBeGreaterThan(0);
    expect(ahead.x).toBeLessThan(0);
    const free = sum();
    avoid(free, 1, 0, { left: 1, ahead: 1, right: 1 }, 1);
    expect(free).toEqual({ x: 0, z: 0 });
  });

  it('looks ahead as far as it is free, and sees what moves too', () => {
    const from = { x: 0, z: 15 };
    expect(clearAhead(collision, from, 0, 4)).toBe(4);
    expect(clearAhead(collision, { x: -15, z: 7 }, Math.PI, 5)).toBeLessThan(3);
    collision.dynamic = [{ x: 0, z: 18, r: 1 }];
    expect(clearAhead(collision, from, 0, 4)).toBeLessThan(2);
  });
});

describe('planning an escape', () => {
  const planner = new EscapePlanner(ground);
  const random = mulberry(5);
  const plan = (from: Point, at: Point | null, more: Partial<EscapeRequest> = {}) =>
    planner.plan({
      ...{ from: { yaw: 0, ...from }, threat: at, others: [], trouble: null, order: {} },
      ...{ config: movementConfig(), random },
      ...more,
    });

  it('leads away from the player, within reach and inside the walls', () => {
    for (let i = 0; i < 40; i++) {
      const from = { x: 0, z: 10 };
      const at = { x: -5, z: 10 };
      const { to, way } = plan(from, at)!;
      expect(distance(to, at)).toBeGreaterThan(8);
      expect(to.x).toBeGreaterThan(-3);
      expect(nav.blocked(to.x, to.z)).toBe(false);
      expect(way.at(-1)).toEqual(to);
      expect(distance(to, from)).toBeLessThanOrEqual(NPC_MOVEMENT.reachMax);
    }
  });

  it('is not always the same, and is the same for the same chances', () => {
    const places = (seed: number) => {
      const random = mulberry(seed);
      return Array.from({ length: 6 }, () => plan({ x: 0, z: 10 }, { x: -5, z: 10 }, { random })!.to);
    };
    expect(places(1)).toEqual(places(1));
    expect(new Set(places(1).map(({ x, z }) => `${x} ${z}`)).size).toBeGreaterThan(2);
  });

  it('goes round a house that is straight behind them', () => {
    // The house is right to the west, the player to the east.
    for (let i = 0; i < 20; i++) {
      const { to, way } = plan({ x: -9, z: 0 }, { x: -5, z: 0 })!;
      expect(way.length).toBeGreaterThanOrEqual(1);
      expect(collision.solidAt(to.x, to.z, 0.5)).toBe(false);
      expect(distance(to, { x: -5, z: 0 })).toBeGreaterThan(5);
    }
  });

  it('takes the free end of a lane', () => {
    for (let i = 0; i < 20; i++) {
      const { to } = plan(LANE, { x: 17.5, z: 5 })!;
      expect(to.z).toBeLessThan(-3);
    }
  });

  it('never leads past the player while there is another way', () => {
    const at = { x: 0, z: 15 };
    for (let i = 0; i < 40; i++) {
      const from = { x: 6, z: 15 };
      let last: Point = from;
      for (const next of plan(from, at)!.way) {
        for (let k = 0; k <= 1; k += 0.05)
          expect(distance({ x: last.x + (next.x - last.x) * k, z: last.z + (next.z - last.z) * k }, at)).toBeGreaterThan(3); // prettier-ignore
        last = next;
      }
    }
  });

  it('gets past the player out of a yard, but only when they are close', () => {
    expect(plan(YARD, { x: 0, z: -18 })?.to.z ?? -29).toBeLessThan(-20);
    const { to, desperate } = plan(YARD, { x: 0, z: -24 })!;
    expect(desperate).toBe(true);
    expect(to.z).toBeGreaterThan(-23);
  });

  it('keeps away from what moves, from others and from where they got stuck', () => {
    collision.dynamic = [{ x: 8, z: 10, r: 2.5 }];
    for (let i = 0; i < 30; i++) {
      const { to } = plan({ x: 0, z: 10 }, { x: -5, z: 10 })!;
      expect(distance(to, { x: 8, z: 10 })).toBeGreaterThan(2.9);
    }
    collision.dynamic = [];
    // The player is beyond the wall, so both ends of the lane are as good, but for the trouble.
    for (const z of [-2, 2])
      for (let i = 0; i < 10; i++)
        expect(plan(LANE, { x: 8, z: 0 }, { trouble: { x: 17.5, z } })!.to.z * z).toBeLessThan(0);
  });

  it('follows an order for a place or a direction', () => {
    const { to } = plan(YARD, null, { order: { target: { x: 17.5, z: 0 } } })!;
    expect(distance(to, LANE)).toBeLessThan(0.5);
    // Into a wall: as near as one can get.
    expect(distance(plan({ x: 0, z: 0 }, null, { order: { target: { x: -11, z: 0 } } })!.to, { x: -11, z: 0 })).toBeLessThan(2.5); // prettier-ignore
    for (let i = 0; i < 10; i++)
      expect(plan({ x: 0, z: 10 }, null, { order: { direction: { x: 0, z: -1 } } })!.to.z).toBeLessThan(7);
  });

  it('knows whether a straight way is free, of what moves too', () => {
    const [a, b] = [{ x: 0, z: 10 }, { x: 10, z: 10 }]; // prettier-ignore
    expect(planner.straight(a, b)).toBe(true);
    expect(planner.straight({ x: -15, z: 8 }, { x: -15, z: -8 })).toBe(false);
    collision.dynamic = [{ x: 5, z: 11, r: 0.8 }];
    expect(planner.straight(a, b)).toBe(false);
    expect(planner.straight(a, { x: 2, z: 10 })).toBe(true);
    collision.dynamic = [{ x: 5, z: 12, r: 0.8 }];
    expect(planner.straight(a, b)).toBe(true);
  });

  it('has no answer with nothing to run from, or in the middle of a wall', () => {
    expect(plan({ x: 0, z: 0 }, null)).toBeNull();
    expect(plan({ x: -32.5, z: -32.5 }, { x: 0, z: 0 })).toBeNull();
    expect(plan({ x: 0, z: 0 }, { x: 0, z: 0 })).not.toBeNull();
  });
});

describe('an escape by itself, without a mind or a figure', () => {
  const STEADY = { weights: { ...NPC_MOVEMENT.weights, wander: 0 }, replanMin: 50, replanMax: 50 };
  /** Somebody who escapes, with others beside them who are only bodies. */
  function runner(at: Point, changes: Partial<MovementConfig> = {}, world = ground, others: readonly Point[] = []) {
    const config = movementConfig(STEADY, changes);
    const body = { ...at, px: at.x, pz: at.z, y: 0, py: 0, yaw: 0, pyaw: 0 };
    const animation = { moveAt: () => {} } as unknown as NpcAnimation;
    const neighbours = (within: number, into: Readonly<Point>[]) => {
      into.length = 0;
      into.push(...others.filter((o) => distance(o, body) < within));
    };
    const mover = new NpcMover(body, animation, world.collision, config, () => false, neighbours);
    const escape = new Escape({
      ...{ body, mover, config, neighbours, player: () => player, random: mulberry(3) },
      ...{ planner: new EscapePlanner(world), collision: world.collision },
    });
    const go = (seconds: number, each?: () => void) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        escape.update(DT);
        mover.update(DT);
        each?.();
      }
    };
    return { body, mover, escape, go };
  }
  const to = (x: number, z: number): NpcOrder => ({ target: { x, z } });

  it('tries another way when something is there that no map shows', () => {
    // A pane of glass across the lane.
    const glass = new CollisionWorld([...collision.statics, wall(16, 19, -5.2, -5)]);
    const { body, escape, go } = runner(LANE, {}, { collision: glass, nav });
    threat(17.5, 5);
    escape.begin({});
    go(3);
    expect(escape.blocked).toBeGreaterThan(0);
    expect(escape.blocked).toBeLessThan(5);
    expect(body.z).toBeGreaterThan(-4.6);
    // Once the player is close, out at the other end.
    Object.assign(player!, { x: 16.6, z: body.z + 2.5 });
    go(6);
    expect(distance(body, player!)).toBeGreaterThan(8);
  });

  it('hesitates if that is how they are, but not with the player beside them', () => {
    const { body, escape, go } = runner({ x: 0, z: 10 }, { hesitate: 1, hesitateTime: 0.5 });
    threat(-8, 10);
    escape.begin({});
    expect(escape.status).toBe('hesitating');
    go(0.25);
    expect(body).toMatchObject({ x: 0, z: 10 });
    go(1.5);
    expect(escape.status).toBe('running');
    expect(distance(body, { x: 0, z: 10 })).toBeGreaterThan(2);
    threat(body.x - 3, body.z);
    escape.begin({});
    expect(escape.status).toBe('running');
  });

  it('turns to another place when the player gets there first', () => {
    const { body, escape, go } = runner({ x: 0, z: 10 });
    threat(-5, 10);
    escape.begin({});
    go(0.6);
    const before = escape.plan!;
    expect(escape.plans).toBe(1);
    const { x, z } = before.way.at(-1)!;
    Object.assign(player!, { x, z });
    const away = distance(body, player!);
    go(0.4);
    expect(escape.plans).toBeGreaterThan(1);
    expect(distance(escape.plan!.to, { x, z })).toBeGreaterThan(5);
    go(1.5);
    expect(distance(body, player!)).toBeGreaterThan(away);
  });

  it('changes its mind as often as it is set to, and not in every step', () => {
    const plans = (every: number) => {
      const { escape, go } = runner({ x: -25, z: 15 }, { replanMin: every, replanMax: every, reachMin: 14, safe: 60 });
      threat(-28, 15);
      escape.begin({});
      go(2);
      return escape.plans;
    };
    expect(plans(0.5)).toBeGreaterThanOrEqual(4);
    expect(plans(0.5)).toBeLessThanOrEqual(6);
    expect(plans(50)).toBe(1);
  });

  it('keeps its distance from somebody who runs beside, as far as its settings say', () => {
    const apart = (separation: number) => {
      const other = { x: 1.2, z: 10 };
      const { body, escape, go } = runner(
        ...[{ x: 0, z: 10 }, { weights: { ...STEADY.weights, separation }, room: 3 }, ground, [other]] as const, // prettier-ignore
      );
      escape.begin(to(0, 28));
      go(2, () => (other.z = body.z));
      return distance(body, other);
    };
    expect(apart(0)).toBeCloseTo(1.2, 0);
    expect(apart(1.5)).toBeGreaterThan(apart(0) + 0.4);
  });

  it('keeps off walls, as far as its settings say', () => {
    /** The least room to the house while the player presses them against it from the side. */
    const room = (avoid: number) => {
      const { body, escape, go } = runner({ x: -8.2, z: 5 }, { weights: { ...STEADY.weights, avoid, flee: 1.5 } });
      threat(-5, 5);
      escape.begin(to(-8, -14));
      let least = 9;
      go(1.4, () => {
        Object.assign(player!, { x: body.x + 3, z: body.z });
        if (Math.abs(body.z) < 3) least = Math.min(least, body.x + 10);
      });
      expect(body.z).toBeLessThan(0);
      return least;
    };
    expect(room(3)).toBeGreaterThan(room(0) + 0.15);
  });

  it('ends where it is told, and forgets everything', () => {
    const { mover, escape, go } = runner({ x: 0, z: 10 });
    threat(-5, 10);
    escape.begin({});
    go(1);
    escape.end();
    expect([escape.status, escape.plan, escape.waypoint]).toEqual(['none', null, null]);
    go(1);
    expect(mover.speed).toBe(0);
  });
});

describe('running away', () => {
  /** Never through anything, never out of the square, always on the ground, no jumps, no sideways slides. */
  function watch(npc: StreetNpc) {
    let last = { ...npc.body };
    const seen = {
      length: 0,
      fastest: 0,
      turn: 0,
      clips: 0,
      clip: npc.character.state,
      held: 1,
      briefest: 9,
      strolls: 0,
      hasty: 0,
    };
    let speed = 0;
    const look = () => {
      // The clip follows the pace one step later.
      if (speed > 4 && (npc.character.state === 'WALK' || npc.character.state === 'IDLE')) seen.strolls++;
      speed = npc.brain.context.mover.speed;
      const { x, z, y, yaw } = npc.body;
      expect(collision.solidAt(x, z, 0.49)).toBe(false);
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(29.6);
      const step = distance(last, npc.body);
      expect(step).toBeLessThan(movementConfig(MOVEMENT_OF[npc.character.definition.id]).topSpeed * DT * 1.05 + 0.03);
      expect(Math.abs(y - last.y)).toBeLessThan(0.05);
      const turn = Math.abs(yaw - last.yaw);
      expect(turn).toBeLessThan(0.3);
      seen.length += step;
      seen.turn += turn;
      seen.fastest = Math.max(seen.fastest, step / DT);
      if (npc.character.state !== seen.clip) {
        seen.clips++;
        // Who stops, stops, whatever they were just about to do, and sets off again when they must.
        if (npc.character.state !== 'IDLE' && seen.clip !== 'IDLE') seen.briefest = Math.min(seen.briefest, seen.held);
        // Every clip of the run gets its time, also the first.
        const { state } = npc.character;
        if (state === 'WALK' && (seen.clip === 'IDLE' || seen.held < 0.34)) seen.hasty++;
        if (state === 'PANIC' && seen.clip === 'RUN' && npc.brain.elapsed < 0.4) seen.hasty++;
        seen.held = 0;
      }
      seen.held += DT;
      seen.clip = npc.character.state;
      last = { ...npc.body };
    };
    return { seen, look };
  }

  it('begins with PANIC on the spot, turned to go, and then gets away and calms down', async () => {
    const { run, put } = await street();
    const npc = put('nervous', { x: 0, z: 10 }, -Math.PI / 2);
    threat(-6, 10);
    const states: (AiState | null)[] = [];
    let moved = 0;
    const { seen, look } = watch(npc);
    run(14, () => {
      const { state } = npc.brain;
      if (states.at(-1) !== state) states.push(state);
      if (state !== 'FLEE' && !states.includes('FLEE')) moved = Math.max(moved, distance(npc.body, { x: 0, z: 10 }));
      look();
    });
    expect(states).toEqual(['IDLE', 'ALERT', 'PANIC', 'FLEE', 'IDLE']);
    expect(moved).toBe(0);
    expect(distance(npc.body, player!)).toBeGreaterThan(movementConfig(MOVEMENT_OF.nervous).safe - 1);
    expect(seen.fastest).toBeGreaterThan(5);
    expect(events.filter((e) => e.type === 'refused')).toEqual([]);
    expect(npc.character.state).toBe('IDLE');
    const { x, z } = npc.body;
    run(1);
    expect(npc.body).toMatchObject({ x, z });
  });

  it('stays in IDLE without a reason', async () => {
    const { run, put } = await street();
    const npc = put('runner', { x: 0, z: 10 });
    run(10);
    expect(npc.brain.state).toBe('IDLE');
    expect(npc.body).toMatchObject({ x: 0, z: 10 });
  });

  it.each(NPC_IDS)(
    'keeps out of everything while the player runs after them: %s',
    async (kind) => {
      const { run, put, scare } = await street();
      const npc = put(kind, { x: 8, z: 6 });
      const p = threat(4, 6);
      scare(npc);
      const { seen, look } = watch(npc);
      let caught = 0;
      run(40, () => {
        // After them at a pace they can all beat for a while.
        const d = Math.max(distance(p, npc.body), 1e-6);
        const pace = Math.min(3.6 * DT, Math.max(0, d - 1.5));
        collision.move(p, ((npc.body.x - p.x) / d) * pace, ((npc.body.z - p.z) / d) * pace, 0.5);
        if (d < 1.6) caught++;
        look();
      });
      expect(seen.length).toBeGreaterThan(40);
      expect(caught * DT).toBeLessThan(6);
      // Not spinning, and no flicker of clips.
      expect(seen.turn / 40).toBeLessThan(2.6);
      expect(seen.clips).toBeLessThan(60);
      expect(seen.briefest).toBeGreaterThan(0.2);
      // Nor does anybody stroll at a run.
      expect(seen.strolls).toBe(0);
      expect(seen.hasty).toBe(0);
      expect(events.filter((e) => e.type === 'refused')).toEqual([]);
    },
    20_000,
  );

  it('gives the run its time after a look back, also when they have just become slow', async () => {
    const { put, scare } = await street();
    const npc = put('runner', { x: 8, z: 6 });
    threat(4, 6);
    scare(npc);
    const { context } = npc.brain;
    // Only the state, with a pace and a look back of our own.
    const manners = { style: 'LOOK_BACK' };
    const escape = { orders: context.data.FLEE, update: () => {}, underOrders: true, status: 'running' };
    const mover = { speed: 6, wantsToMove: true };
    const alone = { ...context, manners, escape, mover } as unknown as typeof context;
    const clips: string[] = [];
    const go = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        fleeing.update(alone, DT);
        clips.push(npc.character.state!);
      }
    };
    go(0.5);
    mover.speed = 1;
    go(0.25);
    manners.style = 'RUN';
    go(0.3);
    expect(clips.at(-1)).toBe('RUN');
    go(0.2);
    expect(clips.at(-1)).toBe('WALK');
    expect(clips.filter((clip, i) => clip !== clips[i - 1])).toEqual(['LOOK_BACK', 'RUN', 'WALK']);
  });

  it('gets out of a yard, round a house and through a lane', async () => {
    const { run, put, scare } = await street();
    for (const [at, from] of [
      [YARD, { x: -1.4, z: -25 }],
      [
        { x: -9, z: 0 },
        { x: -5, z: 0 },
      ],
      [LANE, { x: 17.5, z: 4 }],
    ]) {
      const npc = put('runner', at);
      threat(from.x, from.z);
      scare(npc);
      const { look } = watch(npc);
      let furthest = 0;
      run(9, () => {
        look();
        furthest = Math.max(furthest, distance(npc.body, from));
      });
      expect(furthest).toBeGreaterThan(9);
    }
  });

  it('picks up speed, slows down, and shows the clip that suits the pace', async () => {
    const { run, put, scare } = await street();
    const npc = put('lazy', { x: 0, z: 10 }, Math.PI / 2);
    threat(-4, 10);
    scare(npc);
    const { mover } = npc.brain.context;
    const speeds: number[] = [];
    const clips = new Set<string>();
    run(2, () => {
      speeds.push(mover.speed);
      if (mover.speed > 3.5) clips.add(npc.character.state!);
    });
    const { topSpeed, acceleration } = movementConfig(MOVEMENT_OF.lazy);
    speeds.forEach((v, i) => expect(v - (speeds[i - 1] ?? 0)).toBeLessThan(acceleration * DT * 1.01 + 0.1));
    expect(Math.max(...speeds)).toBeGreaterThan(topSpeed * 0.9);
    expect(clips).toEqual(new Set(['RUN']));
    // Off to IDLE at a run: the last bit takes a moment, and then they stand.
    npc.brain.context.senses.attentive = false;
    npc.brain.request('IDLE');
    const at = { ...npc.body };
    run(1);
    expect(distance(at, npc.body)).toBeGreaterThan(0.05);
    expect(distance(at, npc.body)).toBeLessThan(1.6);
    expect(mover.speed).toBe(0);
    const rest = { ...npc.body };
    run(1);
    expect(distance(rest, npc.body)).toBe(0);
  });

  it('is fast for some and slow for others', async () => {
    const lengths: Partial<Record<NpcId, number>> = {};
    for (const kind of NPC_IDS) {
      const { population, run, put, scare } = await street();
      const npc = put(kind, { x: 0, z: 12 }, Math.PI / 2);
      threat(-3, 12);
      scare(npc);
      const { seen, look } = watch(npc);
      run(2.5, look);
      lengths[kind] = seen.length;
      population.dispose();
    }
    const order = [...NPC_IDS].sort((a, b) => lengths[a]! - lengths[b]!);
    expect(order[0]).toBe('lazy');
    expect(order.at(-1)).toBe('runner');
    expect(lengths.runner).toBeGreaterThan(lengths.lazy! * 1.5);
  });

  it('turns to another way when something comes in between', async () => {
    const { run, put, scare } = await street();
    const npc = put('runner', LANE);
    threat(17.5, 5);
    scare(npc);
    run(0.4);
    // The other end of the lane is closed, and the player stands still.
    collision.dynamic = [{ x: 17.5, z: -6, r: 1.6 }];
    const { look } = watch(npc);
    run(3, look);
    const { escape } = npc.brain.context;
    expect(npc.body.z).toBeGreaterThan(-4.5);
    collision.dynamic = [];
    run(4, look);
    expect(npc.body.z).toBeLessThan(-6);
    expect(escape.plans).toBeGreaterThan(1);
    expect(escape.plans).toBeLessThan(40);
  });

  it('works for many at once, who keep out of each other', async () => {
    const { run, put, scare } = await street();
    const people = Array.from({ length: 12 }, (_, i) =>
      put(NPC_IDS[i % 6], { x: -3 + (i % 4) * 2, z: 10 + Math.floor(i / 4) * 2 }),
    );
    threat(0, 7);
    run(0.2);
    people.forEach(scare);
    const watches = people.map(watch);
    let nearest = 99;
    run(12, () => {
      watches.forEach(({ look }) => look());
      people.forEach((a, i) =>
        people.slice(i + 1).forEach((b) => (nearest = Math.min(nearest, distance(a.body, b.body)))),
      );
    });
    expect(nearest).toBeGreaterThan(0.6);
    for (const { body } of people) expect(distance(body, player!)).toBeGreaterThan(7);
  }, 20_000);

  it('trembles in a corner only while the player is near', async () => {
    const { run, put, scare } = await street();
    const npc = put('nervous', { x: 28, z: -28 });
    const p = threat(20, -20);
    scare(npc);
    run(5);
    const { escape, senses } = npc.brain.context;
    senses.attentive = false;
    expect([escape.status, npc.character.state]).toEqual(['cornered', 'PANIC']);
    const at = { ...npc.body };
    run(3);
    expect(distance(npc.body, at)).toBe(0);
    Object.assign(p, { x: -20, z: 20 });
    run(1);
    expect([escape.status, npc.character.state]).toEqual(['waiting', 'IDLE']);
    // And out of it, when the player is so near that nothing else is left.
    Object.assign(p, { x: npc.body.x - 2.5, z: npc.body.z + 2.5 });
    run(5);
    expect(distance(npc.body, p)).toBeGreaterThan(8);
  });

  it('stops at a kerb, also on the pavement, even if told to go on', async () => {
    const { run, put } = await street();
    const npc = put('runner', { x: -4, z: 25 }, Math.PI / 2);
    npc.brain.context.mover.run(Math.PI / 2, 5);
    const { look } = watch(npc);
    run(2, look);
    expect(npc.body.x).toBeCloseTo(-1.5);
    expect(npc.brain.context.mover.progress).toBe('stuck');
  });

  it('goes to a place it is told, and does there what comes next', async () => {
    const { run, put } = await street();
    const npc = put('confused', { x: 0, z: -15 });
    run(0.2);
    npc.brain.request('ALERT');
    run(0.2);
    npc.brain.request('FLEE', { target: { x: -25, z: 0 }, next: 'HIDE' });
    run(12);
    expect(npc.brain.state).toBe('HIDE');
    expect(distance(npc.body, { x: -25, z: 0 })).toBeLessThan(1.5);
    const { x, z } = npc.body;
    run(3);
    expect(npc.body).toMatchObject({ x, z });
    expect(npc.character.state).toBe('HIDE');
  });

  it('takes nobody anywhere once they are gone', async () => {
    const { population, run, put, scare } = await street();
    const npc = put('runner', { x: 0, z: 10 });
    threat(-3, 10);
    scare(npc);
    run(0.5);
    const { escape } = npc.brain.context;
    const { plans } = escape;
    population.remove(npc.id);
    const at = { ...npc.body };
    npc.update(DT);
    npc.brain.update(DT);
    run(2);
    expect(npc.body).toEqual(at);
    expect(escape.plans).toBe(plans);
    expect(escape.plan).toBeNull();
  });

  it('gives them new walks near where they ended up', async () => {
    const { run, put, scare } = await street();
    const npc = put('runner', { x: 0, z: 10 });
    threat(-3, 10);
    scare(npc);
    run(1);
    player = null;
    run(16);
    expect(npc.brain.state).toBe('IDLE');
    const { stops } = npc.brain.context.patrol;
    expect(distance(stops[0], npc.body)).toBeLessThan(0.01);
    expect(stops.length).toBeGreaterThan(1);
  });

  it('is the same for the same seed', async () => {
    const once = async () => {
      const { population, run, put, scare } = await street();
      const npc = put('nervous', { x: 0, z: 10 });
      threat(-3, 10);
      scare(npc);
      run(6);
      const { x, z } = npc.body;
      population.dispose();
      return { x, z };
    };
    expect(await once()).toEqual(await once());
  });
});
