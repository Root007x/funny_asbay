import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LineOfSight } from '../../src/game/ai/LineOfSight';
import type { PlayerPlace } from '../../src/game/ai/NpcSenses';
import { NPC_IDS } from '../../src/game/characters/npc/definitions';
import { NpcAssets } from '../../src/game/characters/npc/NpcAssets';
import type { NpcId } from '../../src/game/characters/npc/types';
import { COVER, coverConfig, hidingConfig, type CoverConfig, type HidingConfig } from '../../src/game/config/hiding';
import { npcAiConfig, type NpcAiConfig } from '../../src/game/config/npcAi';
import { PERSONALITIES, personalityConfig, type HidingManner } from '../../src/game/config/npcPersonality';
import { populationConfig } from '../../src/game/config/population';
import type { Point } from '../../src/game/core/math';
import { NpcFactory } from '../../src/game/population/NpcFactory';
import { NpcPopulation, type AiEvent } from '../../src/game/population/NpcPopulation';
import { SpawnPlaces } from '../../src/game/population/SpawnPlaces';
import type { StreetNpc } from '../../src/game/population/StreetNpc';
import { boxCollider, roundCollider, type ColliderKind } from '../../src/game/world/collision/colliders';
import { CollisionWorld } from '../../src/game/world/collision/CollisionWorld';
import { CoverRegistry, type CoverObject, type HidingPlace } from '../../src/game/world/cover/CoverRegistry';
import { findCovers } from '../../src/game/world/cover/findCovers';
import { lengthInside, shieldOf } from '../../src/game/world/cover/shield';
import { VisitingCovers } from '../../src/game/world/cover/VisitingCovers';
import { NavGrid } from '../../src/game/world/NavGrid';
import { SpotBook } from '../../src/game/world/SpotBook';
import { EventBlockers } from '../../src/game/world/sightBlockers';
import type { Solid } from '../../src/game/world/types';
import { readModels, TestLoader } from './npcModelFiles';

const DT = 1 / 60;
beforeAll(readModels);

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** What stands in the square: a box of a kind, and how high the shapes on it are. 0: nothing that blocks the view. */
interface Thing {
  kind: ColliderKind;
  x: number;
  z: number;
  w: number;
  d: number;
  height: number;
  /** How far the shape is off the ground. */
  lift?: number;
}
const WALL: Thing = { kind: 'wall', x: 0, z: 10, w: 6, d: 0.4, height: 2 };
const VAN: Thing = { kind: 'vehicle', x: -15, z: 0, w: 5, d: 2.2, height: 2.6 };
const STALL: Thing = { kind: 'stall', x: 15, z: 0, w: 3, d: 1.6, height: 2.2 };
const THINGS = [WALL, VAN, STALL];

/** A square of 60 by 60 with a wall round it, and things in it. */
function square(things: readonly Thing[], more: ReturnType<typeof boxCollider>[] = []) {
  const edge = (x: number, z: number, w: number, d: number) => boxCollider('boundary', x, z, w, d);
  const collision = new CollisionWorld([
    ...[edge(0, 32, 68, 4), edge(0, -32, 68, 4), edge(32, 0, 4, 68), edge(-32, 0, 4, 68)],
    ...things.map(({ kind, x, z, w, d }) => boxCollider(kind, x, z, w, d)),
    ...more,
  ]);
  const nav = new NavGrid({ x0: -34, x1: 34, z0: -34, z1: 34 }, (x, z) => collision.solidAt(x, z, 0.5));
  const shapes = things
    .filter(({ height }) => height)
    .map(({ x, z, w, d, height, lift = 0 }) => {
      const shape = new THREE.BoxGeometry(w, height, d).translate(x, lift + height / 2, z);
      return new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    });
  return { collision, nav, shapes };
}
const covers = (things: readonly Thing[], changes: Partial<CoverConfig> = {}) => findCovers(square(things), changes);

describe('the settings of hiding', () => {
  it.each<[Partial<HidingConfig>, string]>([
    [{ every: 0 }, 'every is not above 0'],
    [{ startle: -1 }, 'startle is not above 0'],
    [{ lead: NaN }, 'lead is no amount'],
    [{ shield: 1.2 }, 'shield is no share'],
    [{ tooClose: 9 }, 'tooClose is above lead'],
    [{ weights: { ...hidingConfig().weights, walk: -1 } }, 'the weight of walk is no amount'],
  ])('refuse %o', (changes, message) => {
    expect(() => hidingConfig(changes)).toThrow(message);
    expect(() => npcAiConfig({ hiding: { ...hidingConfig(), ...changes } })).toThrow(message);
  });

  it.each<[Partial<CoverConfig>, string]>([
    [{ minLength: 0 }, 'minLength is not above 0'],
    [{ gap: 0.3 }, 'gap leaves people inside the cover'],
    [{ inset: -1 }, 'inset or clear is no amount'],
    [{ capacity: { wall: -2 } }, 'the capacity of wall is no amount'],
  ])('refuse covers with %o', (changes, message) => {
    expect(() => coverConfig(changes)).toThrow(message);
  });

  it.each<[Partial<HidingManner>, string]>([
    [{ patience: [5, 99] }, 'patience is no time to hide'],
    [{ after: [3, 1] }, 'after is no time to hide'],
    [{ open: 2 }, 'open is not from 0 to 1'],
    [{ near: -2 }, 'near is not from -1 to 1'],
    [{ reach: 0 }, 'reach is not up to'],
    [{ peeks: 99 }, 'peeks are not 0 to 30 a minute'],
    [{ entrance: 'fly' as never }, 'there is no gesture fly'],
  ])('refuse a person with %o', (changes, message) => {
    const hiding = { ...PERSONALITIES.lazy.hiding, ...changes };
    expect(() => personalityConfig('lazy', { hiding })).toThrow(message);
  });

  it('differ for each personality, as it suits them', () => {
    const { nervous, overconfident, lazy, dramatic, confused, fastRunner } = PERSONALITIES;
    const most = (key: 'after' | 'patience') => (p: typeof lazy) => p.hiding[key][1];
    for (const other of [overconfident, lazy, dramatic, confused, fastRunner]) {
      expect(most('after')(nervous)).toBeLessThan(most('after')(other));
      expect(nervous.hiding.peeks).toBeGreaterThan(other.hiding.peeks);
      if (other !== lazy) expect(lazy.hiding.reach).toBeLessThan(other.hiding.reach);
      if (other !== overconfident) expect(overconfident.hiding.open).toBeGreaterThan(other.hiding.open);
      if (other !== fastRunner) expect(fastRunner.hiding.near).toBeLessThan(other.hiding.near);
    }
    expect([dramatic.hiding.entrance, confused.hiding.entrance]).toEqual(['despair', 'lookAround']);
  });
});

describe('the shield', () => {
  const box = boxCollider('wall', 0, 5, 4, 1);

  it('measures how much of a line lies inside an outline, however it is turned', () => {
    expect(lengthInside(box, { x: 0, z: 0 }, { x: 0, z: 10 })).toBeCloseTo(1);
    expect(lengthInside(box, { x: 3, z: 0 }, { x: 3, z: 10 })).toBe(0);
    expect(lengthInside(box, { x: 0, z: 0 }, { x: 0, z: 4 })).toBe(0);
    const turned = boxCollider('wall', 0, 5, 4, 1, Math.PI / 2);
    expect(lengthInside(turned, { x: 0, z: 0 }, { x: 0, z: 10 })).toBeCloseTo(4);
  });

  it('is whole behind the middle, half at the end, and nothing beside it or on the near side', () => {
    const viewer = { x: 0, z: -5 };
    expect(shieldOf(box, { x: 0, z: 6.2 }, viewer)).toBe(1);
    const atTheEnd = shieldOf(box, { x: 2.2, z: 6.2 }, viewer);
    expect(atTheEnd).toBeGreaterThan(0);
    expect(atTheEnd).toBeLessThan(1);
    expect(shieldOf(box, { x: 4, z: 6.2 }, viewer)).toBe(0);
    expect(shieldOf(box, { x: 0, z: 3.8 }, viewer)).toBe(0);
    expect(shieldOf(box, viewer, viewer)).toBe(0);
  });
});

describe('the book of places', () => {
  it('gives no place to two people, and nobody two places', () => {
    const book = new SpotBook();
    const [a, b] = [{ id: 'a' }, { id: 'b' }];
    expect(book.reserve(a, 'ann')).toBe(true);
    expect(book.reserve(a, 'ann')).toBe(true);
    expect(book.reserve(a, 'bob')).toBe(false);
    expect(book.reserve(b, 'ann')).toBe(false);
    expect([book.userOf(a), book.userOf(b), book.size]).toEqual(['ann', null, 1]);
    expect([book.release('ann'), book.release('ann')]).toEqual([true, false]);
    expect(book.reserve(a, 'bob')).toBe(true);
    book.vacate(a);
    expect(book.size).toBe(0);
    expect(book.reserve(b, 'bob')).toBe(true);
  });
});

describe('the bodies', () => {
  it.each(NPC_IDS)('of %s stays out of the cover, however it crouches and leans', async (kind) => {
    const { character } = (await street([])).place(kind, { x: 0, z: 0 });
    const { root, body } = character;
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    character.enter('HIDE', 0);
    const at = new THREE.Vector3();
    let farthest = 0;
    for (const lean of [0, 0.24, -0.24]) {
      body.manner.lean = lean;
      for (let i = 0; i < 150; i++) {
        character.update(DT);
        if (i % 25) continue;
        root.updateMatrixWorld(true);
        root.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const mesh = o as THREE.Mesh;
          for (let v = 0; v < mesh.geometry.attributes.position.count; v += 3)
            farthest = Math.max(farthest, mesh.getVertexPosition(v, at).applyMatrix4(mesh.matrixWorld).z);
        });
      }
    }
    expect(farthest).toBeGreaterThan(0.5);
    expect(farthest).toBeLessThan(COVER.gap);
  });
});

describe('finding covers', () => {
  it('takes what is large enough and cannot be seen through', () => {
    const found = covers(THINGS);
    expect(found.map((c) => c.type).sort()).toEqual(['stall', 'vehicle', 'wall']);
    const van = found.find((c) => c.type === 'vehicle')!;
    expect(van).toMatchObject({ id: 'vehicle-1', outline: { x: -15, z: 0, hw: 2.5, hd: 1.1 }, capacity: 2 });
    expect(van.height).toBeCloseTo(2.6);
    expect(van.shapes).toHaveLength(1);
  });

  it('takes nothing lower than it is told', () => {
    expect(covers(THINGS, { minHeight: 2.1 }).map((c) => c.type)).toEqual(['vehicle', 'stall']);
  });

  it('leaves out what is low, small, open, or of the wrong kind', () => {
    const at = { x: 0, z: 0, w: 3, d: 1 };
    expect(covers([{ ...at, kind: 'furniture', height: 2 }])).toHaveLength(1);
    expect(covers([{ ...at, kind: 'furniture', height: 0.9 }])).toEqual([]);
    expect(covers([{ ...at, kind: 'furniture', height: 2, w: 1.2 }])).toEqual([]);
    // An obstacle that nothing was drawn for, and one with a gap below that shows the knees.
    expect(covers([{ ...at, kind: 'stall', height: 0 }])).toEqual([]);
    expect(covers([{ ...at, kind: 'stall', height: 1.5, lift: 1 }])).toEqual([]);
    for (const kind of ['pole', 'tree', 'animal', 'boundary'] as const)
      expect(covers([{ ...at, kind, height: 2 }])).toEqual([]);
    const { collision, nav } = square([]);
    const round = new CollisionWorld([...collision.statics, roundCollider('vehicle', 0, 0, 1.5)]);
    expect(findCovers({ collision: round, nav, shapes: [] })).toEqual([]);
  });

  it('puts every place beside its cover, facing it, with room for a body and a way there', () => {
    // The two walls share the ground between them.
    const { collision, nav, shapes } = square([...THINGS, { ...WALL, z: 13.2 }]);
    const all = findCovers({ collision, nav, shapes }).flatMap((c) => c.places);
    expect(all.length).toBeGreaterThan(12);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const place of all) {
      expect(collision.solidAt(place.x, place.z, 0.5)).toBe(false);
      expect(nav.walledAt(nav.cellOf(place.door.x, place.door.z))).toBe(false);
      expect(distance(place.door, place)).toBeLessThan(0.75);
      const ahead = { x: place.x + Math.sin(place.yaw) * 1.6, z: place.z + Math.cos(place.yaw) * 1.6 };
      expect(lengthInside(place.cover.outline, place, ahead)).toBeCloseTo(0.35);
      for (const other of all) if (other !== place) expect(distance(place, other)).toBeGreaterThanOrEqual(COVER.apart);
    }
  });

  it('says on which side of whoever hides the cover ends', () => {
    for (const place of covers([WALL])[0].places) {
      const left = place.yaw + Math.PI / 2;
      const reach = place.side * (place.edge + 0.1);
      const end = { x: place.x + Math.sin(left) * reach, z: place.z + Math.cos(left) * reach };
      const beyond = { x: end.x + Math.sin(place.yaw) * 2, z: end.z + Math.cos(place.yaw) * 2 };
      expect(lengthInside(WALL_OUTLINE, end, beyond)).toBe(0);
    }
  });

  it('keeps away from what belongs to the chase, and from the wall at the end of the world', () => {
    const source = square([WALL]);
    const before = findCovers(source)[0].places;
    const after = findCovers({ ...source, keepClear: [before[0]] })[0].places;
    expect(after.some((p) => distance(p, before[0]) < COVER.clear)).toBe(false);
    expect(after.length).toBeLessThan(before.length);
    // Nobody can come up to the other side of this one.
    const { places } = covers([{ kind: 'building', x: 0, z: 29, w: 6, d: 2, height: 4 }])[0] ?? { places: [] };
    expect(places.filter((p) => p.z < 28 && Math.abs(p.x) < 3)).toEqual([]);
    expect(covers([{ kind: 'wall', x: 0, z: 29.9, w: 12, d: 0.2, height: 4 }])).toEqual([]);
  });

  it('takes places by hand, and checks them as well', () => {
    const source = square([WALL]);
    const by = (x: number, z: number) => findCovers({ ...source, points: [{ what: 'a test', x, z }] })[0].places[0];
    expect(by(0.4, 11.5)).toMatchObject({ x: 0.4, z: 11.5 });
    expect(Math.abs(by(0.4, 11.5).yaw)).toBeCloseTo(Math.PI);
    // So near that their head would be in the wall.
    expect(by(0.4, 10.9)).not.toMatchObject({ x: 0.4, z: 10.9 });
    // In the wall.
    expect(by(0.4, 10.3)).not.toMatchObject({ x: 0.4, z: 10.3 });
  });
});
const WALL_OUTLINE = boxCollider('wall', WALL.x, WALL.z, WALL.w, WALL.d);

describe('the registry of covers', () => {
  const registry = () => new CoverRegistry(covers(THINGS));
  const of = (r: CoverRegistry, type: string) => r.all.find((c) => c.type === type)!;

  it('knows who hides where, and lets no more behind a cover than it can hide', () => {
    const r = registry();
    const van = of(r, 'vehicle');
    const [a, b, c] = van.places;
    expect(r.reserve(a, 'ann')).toBe(true);
    expect(r.reserve(a, 'bob')).toBe(false);
    expect(r.reserve(b, 'ann')).toBe(false);
    expect(r.available(van)).toBe(true);
    expect(r.reserve(b, 'bob')).toBe(true);
    expect([r.available(van), r.free(c), r.reserve(c, 'cat'), r.taken]).toEqual([false, false, false, 2]);
    // Asking again for one's own place does no harm, even now.
    expect(r.reserve(a, 'ann')).toBe(true);
    r.release('ann');
    expect([r.available(van), r.userOf(a), r.reserve(c, 'cat')]).toEqual([true, null, true]);
  });

  it('finds what is free and near', () => {
    const r = registry();
    const near = (within: number) => {
      const found: HidingPlace[] = [];
      r.eachNear({ x: -15, z: 3 }, within, (p) => found.push(p));
      return found;
    };
    expect(near(4).length).toBeGreaterThan(0);
    expect(new Set(near(4).map((p) => p.cover.type))).toEqual(new Set(['vehicle']));
    expect(near(4).every((p) => distance(p, { x: -15, z: 3 }) <= 4)).toBe(true);
    expect(new Set(near(60).map((p) => p.cover.type)).size).toBe(3);
    const [a, b] = of(r, 'vehicle').places;
    r.reserve(a, 'ann');
    expect(near(60)).not.toContain(a);
    r.reserve(b, 'bob');
    expect(near(60).some((p) => p.cover.type === 'vehicle')).toBe(false);
  });

  it('forgets a cover that is gone, with whoever was behind it', () => {
    const r = registry();
    const van = of(r, 'vehicle');
    const { version } = r;
    r.reserve(van.places[0], 'ann');
    expect(r.remove(van.id)).toBe(true);
    expect([r.count, r.taken, r.free(van.places[0]), r.reserve(van.places[0], 'ann')]).toEqual([2, 0, false, false]);
    expect(r.remove(van.id)).toBe(false);
    expect(r.version).toBe(version + 1);
    const leave = r.add(van);
    expect(() => r.add(van)).toThrow('already');
    expect([leave(), leave(), r.count]).toEqual([true, false, 2]);
  });
});

describe('what an event brings', () => {
  it('is a cover for as long as it stands still', () => {
    const source = square([]);
    const registry = new CoverRegistry();
    const visiting = new VisitingCovers(registry, source);
    const car: Solid = { x: 0, z: 0, r: 1.2 };
    const small: Solid = { x: 9, z: 0, r: 0.5 };
    const wait = (seconds: number, solids: Solid[] = [car, small]) => {
      source.collision.dynamic = solids;
      for (let t = 0; t < seconds; t += DT) visiting.update(DT, solids);
    };
    for (let i = 0; i < 60; i++) {
      car.x += 0.1;
      wait(DT / 2);
    }
    wait(0.3);
    expect(registry.count).toBe(0);
    wait(1);
    expect(registry.count).toBe(1);
    const [cover] = registry.all;
    expect(cover.outline).toMatchObject({ x: car.x, z: 0 });
    for (const p of cover.places) expect(distance(p, car)).toBeGreaterThan(car.r + 0.5);
    registry.reserve(cover.places[0], 'ann');
    car.x += 0.2;
    wait(DT);
    expect([registry.count, registry.taken]).toEqual([0, 0]);
    wait(1);
    expect(registry.count).toBe(1);
    wait(DT, []);
    expect(registry.count).toBe(0);
  });
});

// ---- People who hide

let player: PlayerPlace | null;
let events: AiEvent[];
const all: NpcPopulation[] = [];
beforeEach(() => {
  player = null;
  events = [];
});
afterEach(() => {
  all.splice(0).forEach((p) => p.dispose());
  vi.restoreAllMocks();
});
const threat = (x: number, z: number): PlayerPlace => (player = { x, y: 0, z, yaw: 0 });

async function street(things: readonly Thing[], ai: Partial<NpcAiConfig> = {}) {
  const source = square(things);
  const registry = new CoverRegistry(findCovers(source));
  const sight = new LineOfSight();
  sight.block(...source.shapes, new EventBlockers(() => source.collision.dynamic));
  const population = new NpcPopulation(
    {
      ...{ scene: new THREE.Scene(), others: () => [], sees: () => false, sight, covers: registry },
      ...{ player: () => player ?? { x: 0, z: 0 }, target: () => player },
    },
    new NpcFactory(new NpcAssets(new TestLoader(), false), NPC_IDS, 0),
    new SpawnPlaces([{ name: 'square', x0: -28, x1: 28, z0: -28, z1: 28, most: 20, weight: 1, yaw: 0 }], source, []),
    populationConfig({
      ...{ seed: 1, playerGap: 0, gap: 0, reach: 90, despawnAt: 99 },
      ...{ initial: 0, target: 0, minimum: 0, maximum: 14, perVariant: 9 },
    }),
    npcAiConfig({ patrol: false, ...ai }),
  );
  population.onState((e) => events.push(e));
  all.push(population);
  await population.initialize();
  const run = (seconds: number, each?: () => boolean | void) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      population.update(DT);
      if (each?.()) return true;
    }
    return false;
  };
  const place = (kind: NpcId, at: Point, yaw = 0) => {
    const npc = population.spawn(kind)!;
    Object.assign(npc.body, { ...at, px: at.x, pz: at.z, y: 0, py: 0, yaw, pyaw: yaw });
    return npc;
  };
  const flee = (npc: StreetNpc) => {
    run(0.2);
    if (npc.brain.state === 'IDLE') npc.brain.request('ALERT');
    run(0.2);
    if (npc.brain.state !== 'FLEE') npc.brain.request('FLEE');
  };
  const hideout = (npc: StreetNpc) => npc.brain.context.hideout;
  const hides = (npc: StreetNpc, within = 15) => run(within, () => hideout(npc).status === 'hidden');
  return { ...source, sight, registry, population, run, place, flee, hideout, hides };
}
const changes = (id: string) =>
  events.flatMap((e) => (e.id === id && e.type === 'change' ? [`${e.from}>${e.to}`] : []));

describe('somebody who hides', () => {
  it('runs behind the wall, step by step, and crouches there out of sight', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    let [longest, inside] = [0, 0];
    const at = { ...npc.body };
    const found = s.run(15, () => {
      longest = Math.max(longest, distance(at, npc.body));
      Object.assign(at, { x: npc.body.x, z: npc.body.z });
      if (s.collision.solidAt(at.x, at.z, 0.45)) inside++;
      const place = s.hideout(npc).place;
      if (place) expect(s.registry.userOf(place)).toBe(npc.id);
      return s.hideout(npc).status === 'hidden';
    });
    expect(found).toBe(true);
    // Never faster than they can run.
    expect(longest).toBeLessThan((npc.brain.context.movement.topSpeed * 1.35) / 60);
    expect(inside).toBe(0);
    const place = s.hideout(npc).place!;
    expect(place.z).toBeGreaterThan(10);
    expect(distance(npc.body, place)).toBeLessThan(0.15);
    s.run(1.2);
    expect(npc.brain.state).toBe('HIDE');
    expect(npc.character.state).toBe('HIDE');
    expect(npc.brain.context.senses.now.visible).toBe(false);
    expect(Math.cos(npc.body.yaw - place.yaw)).toBeGreaterThan(0.95);
    expect(npc.brain.context.mover.speed).toBe(0);
  });

  it('comes out by themselves after a while: to stay if the player is far away, or else to run', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    const [, most] = PERSONALITIES.nervous.hiding.patience;
    expect(s.run(most + 1, () => npc.brain.state !== 'HIDE')).toBe(true);
    expect(npc.brain.state).toBe('IDLE');
    expect([s.registry.taken, s.hideout(npc).status, s.hideout(npc).place]).toEqual([0, 'none', null]);

    const near = s.place('nervous', { x: 0, z: 6 });
    s.population.remove(npc.id);
    s.flee(near);
    expect(s.hides(near)).toBe(true);
    const { place } = s.hideout(near);
    // Right on the other side of the wall.
    threat(place!.x, 6.5);
    expect(s.run(most + 1, () => near.brain.state !== 'HIDE')).toBe(true);
    expect(near.brain.state).toBe('FLEE');
    expect(s.registry.taken).toBe(0);
  });

  it('is found by whoever comes round the wall, starts, and runs; the place is free again', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('lazy', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    s.run(1);
    events = [];
    const { place } = s.hideout(npc);
    threat(place!.x, place!.z + 7);
    s.run(0.3);
    // It takes the lazy a moment to believe it.
    expect(npc.brain.state).toBe('HIDE');
    expect(s.hideout(npc).exposed).toBeGreaterThan(0);
    s.run(2);
    expect(changes(npc.id).slice(0, 2)).toEqual(['HIDE>ALERT', 'ALERT>FLEE']);
    expect(s.registry.userOf(place!)).toBe(null);
    expect(distance(npc.body, place!)).toBeGreaterThan(1);
  });

  it('is found without a look by whoever stands right there', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('lazy', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    const { place } = s.hideout(npc);
    threat(place!.x, place!.z - 1.4);
    events = [];
    s.run(0.2);
    expect(changes(npc.id)[0]).toBe('HIDE>ALERT');
  });

  it('is out of sight behind something that is only as high as they crouch', async () => {
    const s = await street([{ ...WALL, height: 1.45 }]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    s.run(1);
    const { senses } = npc.brain.context;
    let seen = 0;
    s.run(4, () => void (seen += senses.now.visible ? 1 : 0));
    expect([seen, npc.brain.state]).toEqual([0, 'HIDE']);
  });

  it('goes a long way round the player to a place that they are told', async () => {
    const s = await street([WALL]);
    threat(0, 3);
    const npc = s.place('nervous', { x: 0, z: -7 });
    s.run(0.2);
    npc.brain.request('ALERT');
    s.run(0.2);
    npc.brain.request('FLEE');
    s.run(0.2);
    npc.brain.request('HIDE', { spot: s.registry.all[0].places.find((p) => p.z > 10)! });
    let nearest = 99;
    s.run(12, () => {
      nearest = Math.min(nearest, distance(npc.body, player!));
      return npc.brain.state !== 'HIDE' || s.hideout(npc).status === 'hidden';
    });
    expect(nearest).toBeGreaterThan(3.5);
  });

  it('is not thought of at once by those who are slow to, not even after a panic', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('overconfident', { x: 0, z: 6 });
    s.run(0.2);
    npc.brain.request('ALERT');
    s.run(0.2);
    npc.brain.request('PANIC', { duration: 0.4 });
    s.run(1.8);
    expect(npc.brain.state).toBe('FLEE');
    expect(s.population.hider.asked).toBe(0);
  });

  it('is left alone for a while by whoever has just been found', async () => {
    const s = await street(THINGS);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    s.registry.remove(s.hideout(npc).place!.cover.id);
    s.run(0.3);
    const { asked } = s.population.hider;
    s.run(4);
    expect(s.population.hider.asked).toBe(asked);
  });

  it('has another try on the way only as often as allowed', async () => {
    const spoil = async (changes: number) => {
      const s = await street([WALL, { ...WALL, x: 14, z: 6 }], { hiding: hidingConfig({ changes }) });
      threat(0, -4);
      const npc = s.place('nervous', { x: 7, z: 2 });
      s.flee(npc);
      expect(s.run(6, () => s.hideout(npc).status === 'going')).toBe(true);
      // At once, before they may change their mind again: that must not be forgotten.
      s.registry.remove(s.hideout(npc).place!.cover.id);
      s.run(0.2);
      return s.hideout(npc).status;
    };
    expect(await spoil(1)).toBe('going');
    expect(await spoil(0)).toBe('none');
  });

  it('never keeps anybody on the way for ever', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.run(6, () => s.hideout(npc).status === 'going')).toBe(true);
    // Whatever it is that holds them up.
    vi.spyOn(npc.brain.context.escape, 'update').mockImplementation(() => {});
    npc.brain.context.mover.halt();
    expect(s.run(13, () => npc.brain.state !== 'HIDE')).toBe(true);
    expect(s.registry.taken).toBe(0);
  });

  it('gets over a short glimpse', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('lazy', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    const { place } = s.hideout(npc);
    threat(place!.x, place!.z + 9);
    s.run(0.35);
    threat(0, 0);
    s.run(2.5);
    expect(npc.brain.state).toBe('HIDE');
    expect(s.hideout(npc).exposed).toBe(0);
  });

  it('runs on when there is nothing to hide behind, or only what does not hide them', async () => {
    const s = await street([]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    s.run(6);
    expect(changes(npc.id).some((c) => c.endsWith('>HIDE'))).toBe(false);
    expect(distance(npc.body, player!)).toBeGreaterThan(12);

    const other = await street([{ ...WALL, height: 0.9 }]);
    const second = other.place('nervous', { x: 0, z: 6 });
    other.flee(second);
    other.run(6);
    expect(other.hideout(second).considered).toEqual([]);
  });

  it('never hides if that is switched off', async () => {
    const s = await street([WALL], { hiding: hidingConfig({ enabled: false }) });
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    s.run(6);
    expect(changes(npc.id).some((c) => c.endsWith('>HIDE'))).toBe(false);
  });

  it('does not run past the player for it', async () => {
    const s = await street([WALL]);
    threat(0, 5);
    const npc = s.place('nervous', { x: 0, z: -4 });
    s.flee(npc);
    let nearest = 99;
    s.run(8, () => void (nearest = Math.min(nearest, distance(npc.body, player!))));
    expect(nearest).toBeGreaterThan(5);
  });

  it('gives the place up on the way when the player spoils it', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 8, z: 4 });
    s.flee(npc);
    expect(s.run(6, () => s.hideout(npc).status === 'going')).toBe(true);
    const { place } = s.hideout(npc);
    // Now it is on the wrong side.
    threat(place!.x, place!.z + 6);
    s.run(0.5);
    expect(s.hideout(npc).place).not.toBe(place);
    expect(s.registry.userOf(place!)).toBe(null);
  });

  it('runs when the cover itself is taken away', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    s.registry.remove(s.hideout(npc).place!.cover.id);
    s.run(0.3);
    expect(npc.brain.state).toBe('FLEE');
    expect(s.hideout(npc).place).toBe(null);
  });

  it('leaves nothing reserved when they are sent home or the street is emptied', async () => {
    const s = await street(THINGS);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    const other = s.place('nervous', { x: -10, z: 0 });
    s.flee(npc);
    s.flee(other);
    expect(s.run(10, () => s.registry.taken === 2)).toBe(true);
    s.population.remove(npc.id);
    expect(s.registry.taken).toBe(1);
    s.population.clear();
    expect(s.registry.taken).toBe(0);
  });

  it('shares no place with anybody, and no cover with too many', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const people = [-3, -1.5, 0, 1.5, 3, 4.5].map((x) => s.place('nervous', { x, z: 6 }));
    s.run(0.2);
    people.forEach((n) => n.brain.state === 'IDLE' && n.brain.request('ALERT'));
    s.run(0.2);
    people.forEach((n) => n.brain.state !== 'FLEE' && n.brain.request('FLEE'));
    let most = 0;
    s.run(10, () => {
      const places = people.map((n) => s.hideout(n).place).filter((p) => p !== null);
      expect(new Set(places).size).toBe(places.length);
      expect(places.length).toBe(s.registry.taken);
      most = Math.max(most, places.length);
    });
    expect(most).toBe(COVER.capacity.wall);
  });

  it('hides behind what an event has brought, and notices when it drives off', async () => {
    const s = await street([]);
    const car: Solid = { x: 0, z: 10, r: 1.25 };
    s.collision.dynamic = [car];
    const visiting = new VisitingCovers(s.registry, s);
    for (let i = 0; i < 60; i++) visiting.update(DT, [car]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    expect(npc.body.z).toBeGreaterThan(10);
    s.run(0.5);
    expect(npc.brain.context.senses.now.visible).toBe(false);
    car.x += 1;
    visiting.update(DT, [car]);
    s.run(0.3);
    expect(npc.brain.state).toBe('FLEE');
  });

  it('crouches where they are when they are told to hide and nothing else, but not for ever', async () => {
    const s = await street([]);
    const npc = s.place('lazy', { x: 0, z: 6 });
    s.run(0.2);
    npc.brain.request('ALERT');
    s.run(0.2);
    npc.brain.request('FLEE', { direction: { x: 0, z: 1 } });
    s.run(0.2);
    expect(npc.brain.request('HIDE')).toBe(true);
    s.run(1);
    expect([npc.brain.state, s.hideout(npc).status, npc.character.state]).toEqual(['HIDE', 'hidden', 'HIDE']);
    s.run(PERSONALITIES.lazy.hiding.patience[1] + 1);
    expect(npc.brain.state).toBe('IDLE');
  });

  it('makes a scene beside the cover first, if that is their way and nobody sees it', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const enters = (kind: NpcId) => {
      const npc = s.place(kind, { x: 0, z: 6 });
      s.flee(npc);
      const place = s.registry.all[0].places.find((p) => p.z > 10 && s.registry.free(p))!;
      npc.brain.request('HIDE', { spot: place });
      const gestures = new Set<string | null>();
      s.run(15, () => {
        if (s.hideout(npc).status === 'arriving') gestures.add(npc.character.body.gesture);
        return s.hideout(npc).status === 'hidden';
      });
      expect(s.hideout(npc).status).toBe('hidden');
      s.run(0.6);
      expect(npc.character.body.gesture).toBe(null);
      s.population.remove(npc.id);
      return gestures;
    };
    expect(enters('dramatic')).toContain('despair');
    expect(enters('confused')).toContain('lookAround');
    expect(enters('lazy')).toEqual(new Set([null]));
  });

  it('stops making a scene when the player sees it', async () => {
    // Too low for whoever stands behind it.
    const s = await street([{ ...WALL, height: 1.45 }]);
    threat(0, 0);
    const npc = s.place('dramatic', { x: 0, z: 6 });
    s.flee(npc);
    npc.brain.request('HIDE', { spot: s.registry.all[0].places.find((p) => p.z > 10)! });
    let scene = 0;
    s.run(15, () => {
      if (s.hideout(npc).entrance) scene += DT;
      return s.hideout(npc).status === 'hidden';
    });
    expect(s.hideout(npc).status).toBe('hidden');
    // They notice as soon as they have turned round.
    expect(scene).toBeLessThan(0.7);
  });

  it('asks for no clip twice in a row', async () => {
    const s = await street([WALL]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 6 });
    s.flee(npc);
    expect(s.hides(npc)).toBe(true);
    const enter = vi.spyOn(npc.character, 'enter');
    s.run(6);
    expect(npc.brain.state).toBe('HIDE');
    expect(enter).not.toHaveBeenCalled();
  });

  it('looks out now and then, with the head only or on their feet, as it is their way', async () => {
    const s = await street([WALL]);
    threat(0, -8);
    const looks = (kind: NpcId, seconds: number) => {
      const npc = s.place(kind, { x: 0, z: 6 });
      const place = s.registry.all[0].places.find((p) => p.z > 10 && s.registry.free(p))!;
      s.run(0.2);
      npc.brain.request('ALERT');
      s.run(0.2);
      npc.brain.request('FLEE');
      s.run(0.2);
      npc.brain.request('HIDE', { spot: place });
      const seen = { glance: 0, rise: 0 };
      let before: string | null = null;
      s.run(seconds, () => {
        const { peek } = s.hideout(npc);
        if (peek && peek !== before) seen[peek]++;
        if (peek === 'rise') expect(npc.character.state).toBe('IDLE');
        before = peek;
        return npc.brain.state !== 'HIDE';
      });
      s.population.remove(npc.id);
      return seen;
    };
    const times = <T>(n: number, make: () => T) => Array.from({ length: n }, make);
    const sum = (kind: NpcId) =>
      times(5, () => looks(kind, 14)).reduce((a, b) => ({ glance: a.glance + b.glance, rise: a.rise + b.rise }));
    const [nervous, overconfident] = [sum('nervous'), sum('overconfident')];
    expect(nervous.rise).toBe(0);
    expect(nervous.glance).toBeGreaterThan(5);
    expect(overconfident.rise).toBeGreaterThan(0);
  });
});

describe('the choice of a place', () => {
  const NEAR: Thing = { kind: 'wall', x: 0, z: 9, w: 5, d: 0.4, height: 2 };
  const FAR: Thing = { kind: 'wall', x: 0, z: 22, w: 5, d: 0.4, height: 2 };
  const choose = async (kind: NpcId, things: readonly Thing[], own: Partial<HidingManner> = {}, height = 0) => {
    const s = await street(things);
    threat(0, -2).y = height;
    const npc = s.place(kind, { x: 0, z: 5 });
    const { context } = npc.brain;
    const cover: (CoverObject | null)[] = [];
    for (let i = 0; i < 12; i++) {
      const { best, ranking } = s.population.hider.choose({
        ...{ from: npc.body, threat: player!, others: [], except: null, movement: context.movement },
        ...{ manner: { ...context.manners.profile.hiding, ...own }, random: context.random, heights: [0.9, 0.4] },
      });
      const values = ranking.map((r) => r.value);
      expect(values).toEqual([...values].sort((a, b) => b - a));
      for (const { place } of ranking) expect(shieldOf(place.cover.outline, place, player!)).toBeGreaterThan(0.5);
      if (best) {
        expect(shieldOf(best.place.cover.outline, best.place, player!)).toBeGreaterThan(0.5);
        expect(s.sight.clear({ x: 0, y: 1.43, z: -2 }, { x: best.place.x, y: 0.9, z: best.place.z })).toBe(false);
      }
      cover.push(best?.place.cover ?? null);
    }
    return cover;
  };
  const share = (found: (CoverObject | null)[], { z }: Thing) =>
    found.filter((c) => c?.outline.z === z).length / found.length;

  it('is near for the lazy and far for the runner', async () => {
    expect(share(await choose('lazy', [NEAR, FAR]), NEAR)).toBe(1);
    expect(share(await choose('runner', [NEAR, FAR]), FAR)).toBeGreaterThan(0.8);
  });

  it('is none if the only cover is too far for them', async () => {
    expect(share(await choose('lazy', [FAR]), FAR)).toBe(0);
    expect(share(await choose('runner', [FAR]), FAR)).toBeGreaterThan(0.8);
  });

  it('is none if nothing is good enough for them, or if the player looks over the cover', async () => {
    expect(share(await choose('lazy', [NEAR]), NEAR)).toBe(1);
    expect(share(await choose('lazy', [NEAR], { picky: 9 }), NEAR)).toBe(0);
    expect(share(await choose('lazy', [NEAR], {}, 40), NEAR)).toBe(0);
  });

  it('leaves out a place where somebody just happens to stand', async () => {
    const s = await street([NEAR]);
    threat(0, -2);
    const npc = s.place('nervous', { x: 0, z: 5 });
    const { context } = npc.brain;
    const choose = (others: Point[]) =>
      s.population.hider.choose({
        ...{ from: npc.body, threat: player!, others, except: null, movement: context.movement },
        ...{ manner: context.manners.profile.hiding, random: context.random, heights: [0.9, 0.4] },
      }).ranking;
    const [first, ...rest] = choose([]);
    expect(rest.length).toBeGreaterThan(0);
    expect(choose([first.place]).some(({ place }) => place === first.place)).toBe(false);
  });

  it('searches no ways and casts no ray when nothing near is any good', async () => {
    const s = await street([{ ...WALL, z: -20 }]);
    threat(0, 0);
    const npc = s.place('nervous', { x: 0, z: 12 });
    s.flee(npc);
    s.run(4);
    expect(s.population.hider.asked).toBeGreaterThan(2);
    expect(s.population.hider.searched).toBe(0);
  });
});
