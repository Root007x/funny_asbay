import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NPC_DEFINITIONS, NPC_IDS } from '../../src/game/characters/npc/definitions';
import { LineOfSight } from '../../src/game/ai/LineOfSight';
import { NpcAssets } from '../../src/game/characters/npc/NpcAssets';
import type { NpcId } from '../../src/game/characters/npc/types';
import { crowdOf, POPULATION, populationConfig, type PopulationConfig } from '../../src/game/config/population';
import { mulberry } from '../../src/game/core/random';
import { NpcFactory } from '../../src/game/population/NpcFactory';
import { NpcPopulation, type PopulationEvent } from '../../src/game/population/NpcPopulation';
import { inSight } from '../../src/game/population/sight';
import { ROOM, SpawnPlaces } from '../../src/game/population/SpawnPlaces';
import { AREAS, areaAt } from '../../src/game/world/areas';
import { boxCollider, roundCollider } from '../../src/game/world/collision/colliders';
import { CollisionWorld } from '../../src/game/world/collision/CollisionWorld';
import { NavGrid } from '../../src/game/world/NavGrid';
import { SPAWN_ZONES, type SpawnZone } from '../../src/game/world/spawnZones';
import { models, readModels, TestLoader } from './npcModelFiles';

const DT = 1 / 60;
beforeAll(readModels);
afterEach(() => vi.restoreAllMocks());

/** A square with a house, a pole and a raised pavement; the south-west corner is walled off. */
const collision = new CollisionWorld(
  [
    boxCollider('building', 0, -20, 12, 8),
    roundCollider('pole', 20, 20, 0.4),
    boxCollider('wall', -30, 24, 20, 1),
    boxCollider('wall', -20, 32, 1, 17),
  ],
  [{ x0: 10, x1: 30, z0: -30, z1: -10, y: 0.15 }],
);
const nav = new NavGrid({ x0: -40, x1: 40, z0: -40, z1: 40 }, (x, z) => collision.solidAt(x, z, 0.5));
nav.seal({ x: 0, z: 0 });
const zone = (name: string, x0: number, x1: number, z0: number, z1: number, more: Partial<SpawnZone> = {}) => ({
  ...{ name, x0, x1, z0, z1, most: 3, weight: 1, yaw: 0 },
  ...more,
});
const ZONES: readonly SpawnZone[] = [
  zone('house', -9, 9, -27, -13),
  zone('pavement', 12, 28, -28, -12),
  zone('pole', 15, 25, 15, 25),
  zone('west', -28, -14, -10, 10),
  zone('east', 14, 28, -6, 8),
];
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the settings of the population', () => {
  it('make sense, and fit the zones and the cast', () => {
    expect(populationConfig()).toEqual(POPULATION);
    expect(SPAWN_ZONES.reduce((sum, z) => sum + z.most, 0)).toBeGreaterThan(POPULATION.maximum);
    expect(NPC_IDS.length * POPULATION.perVariant).toBeGreaterThanOrEqual(POPULATION.maximum);
  });

  it.each<[Partial<PopulationConfig>, string]>([
    [{ minimum: 9, target: 8 }, 'minimum'],
    [{ target: 99 }, 'target'],
    [{ initial: 99 }, 'initial'],
    [{ playerGap: 50 }, 'playerGap'],
    [{ despawnAt: 10 }, 'despawnAt'],
    [{ interval: 0 }, 'interval'],
    [{ maximum: NaN }, 'maximum'],
    [{ perStep: 1.5 }, 'perStep'],
  ])('refuse %o', (changes, name) => {
    expect(() => populationConfig(changes)).toThrow(name);
  });

  it('can ask for a number of people, but never for more than the maximum', () => {
    expect(crowdOf(3)).toMatchObject({ minimum: 3, target: 3, initial: 3, maximum: POPULATION.maximum });
    expect(crowdOf(5000)).toMatchObject({ target: POPULATION.maximum, initial: POPULATION.maximum });
    expect(crowdOf(0)).toMatchObject({ target: 0, initial: 0 });
  });
});

describe('the zones of the street', () => {
  it('lie inside the world, have names of their own, and hold somebody', () => {
    expect(new Set(SPAWN_ZONES.map((z) => z.name)).size).toBe(SPAWN_ZONES.length);
    for (const { name, x0, x1, z0, z1, most, weight } of SPAWN_ZONES) {
      expect(x1 - x0, name).toBeGreaterThan(1);
      expect(z1 - z0, name).toBeGreaterThan(0.9);
      expect(most * weight, name).toBeGreaterThan(0);
      for (const [x, z] of [
        [x0, z0],
        [x1, z0],
        [x0, z1],
        [x1, z1],
      ])
        // prettier-ignore
        expect(areaAt(x, z, AREAS), `${name} at ${x}, ${z}`).not.toBeNull();
    }
  });
});

describe('what the player may see', () => {
  const player = { x: 0, z: 0 };
  it('is ahead of the camera, which stands behind the player', () => {
    // 0 looks along -z.
    expect(inSight(player, 0, { x: 0, z: -20 })).toBe(true);
    expect(inSight(player, 0, { x: 3, z: 4 })).toBe(true);
    expect(inSight(player, 0, { x: 0, z: 20 })).toBe(false);
    expect(inSight(player, 0, { x: 30, z: 0 })).toBe(false);
    expect(inSight(player, Math.PI, { x: 0, z: 20 })).toBe(true);
    expect(inSight(player, Math.PI / 2, { x: -20, z: 0 })).toBe(true);
  });
});

describe('choosing a place', () => {
  const places = new SpawnPlaces(ZONES, { collision, nav }, [{ x: 20, z: 0 }]);
  const ask = { player: { x: 0, z: 0 }, others: [], standing: new Map<string, number>(), unseen: null };
  const find = (seed: number, more = {}, config = populationConfig()) =>
    places.find({ ...ask, ...more }, config, mulberry(seed)).place;
  const many = (more = {}, config?: PopulationConfig) =>
    Array.from({ length: 300 }, (_, i) => find(i, more, config)).filter((p) => p !== null);

  it('gives only free, reachable ground inside a zone, at the height of the paving', () => {
    const found = many();
    expect(found.length).toBeGreaterThan(280);
    for (const { x, y, z, zone } of found) {
      const home = ZONES.find((o) => o.name === zone)!;
      expect(x >= home.x0 && x <= home.x1 && z >= home.z0 && z <= home.z1).toBe(true);
      expect(nav.blocked(x, z)).toBe(false);
      expect(collision.solidAt(x, z, ROOM)).toBe(false);
      expect(y).toBe(collision.floorAt(x, z));
      expect(distance({ x, z }, { x: 20, z: 0 })).toBeGreaterThan(1);
    }
    expect(found.some((p) => p.y === 0.15)).toBe(true);
  });

  it('spreads over all zones, and not in rows', () => {
    const found = many();
    expect(new Set(found.map((p) => p.zone)).size).toBe(ZONES.length);
    expect(new Set(found.map((p) => p.x.toFixed(3))).size).toBeGreaterThan(200);
    expect(new Set(found.map((p) => p.yaw.toFixed(3))).size).toBeGreaterThan(200);
  });

  it('gives the same place for the same chances', () => {
    expect(find(5)).toEqual(find(5));
    expect(find(5)).not.toEqual(find(6));
  });

  it('keeps its distance from the player and from others', () => {
    const config = populationConfig({ playerGap: 12, reach: 24, gap: 5 });
    const player = { x: 8, z: 0 };
    const others = [{ x: 20, z: 5 }, { x: -20, z: 0 }]; // prettier-ignore
    const found = many({ player, others }, config);
    expect(found.length).toBeGreaterThan(50);
    for (const p of found) {
      expect(distance(p, player)).toBeGreaterThanOrEqual(12);
      expect(distance(p, player)).toBeLessThanOrEqual(24);
      for (const o of others) expect(distance(p, o)).toBeGreaterThanOrEqual(5);
    }
  });

  it('fills no zone beyond its limit, and prefers empty ones', () => {
    const standing = new Map([['west', 3], ['east', 3], ['pole', 2]]); // prettier-ignore
    const found = many({ standing });
    const count = (name: string) => found.filter((p) => p.zone === name).length;
    expect(count('west') + count('east')).toBe(0);
    expect(count('pole')).toBeGreaterThan(0);
    expect(count('pole')).toBeLessThan(count('pavement') * 0.7);
  });

  it('goes by the weights', () => {
    const uneven = new SpawnPlaces(
      [zone('a', -28, -14, -10, 10, { weight: 5 }), zone('b', 14, 28, -6, 8)],
      { collision, nav },
      [],
    );
    const names = Array.from({ length: 300 }, (_, i) => uneven.find(ask, POPULATION, mulberry(i)).place?.zone);
    expect(names.filter((n) => n === 'a').length).toBeGreaterThan(200);
    expect(names).toContain('b');
  });

  it('stays out of sight when told to', () => {
    const found = many({ unseen: ({ x }: { x: number }) => x > 0 });
    expect(found.length).toBeGreaterThan(100);
    expect(found.every((p) => p.x > 0)).toBe(true);
  });

  it('avoids what has been put on the street for a while', () => {
    collision.dynamic = [{ x: -21, z: 0, r: 8 }];
    const found = many();
    collision.dynamic = [];
    expect(found.some((p) => p.zone === 'west')).toBe(true);
    for (const p of found) expect(distance(p, { x: -21, z: 0 })).toBeGreaterThan(8);
  });

  it('gives up after the allowed number of tries, and says why', () => {
    const random = vi.fn(mulberry(1));
    const { place, misses } = places.find({ ...ask, unseen: () => false }, populationConfig({ attempts: 7 }), random);
    expect(place).toBeNull();
    expect(Object.values<number>({ ...misses }).reduce((a, b) => a + b, 0)).toBe(7);
    expect(misses.seen).toBeGreaterThan(0);
    expect(random.mock.calls.length).toBeLessThan(7 * 6);
    // Nowhere to begin with.
    const nowhere = places.find({ ...ask, player: { x: 900, z: 900 } }, POPULATION, mulberry(1));
    expect(nowhere).toMatchObject({ place: null, misses: { zones: 1 } });
  });

  it('says which zones have no free ground', () => {
    const sealed = [zone('sealed', -38, -24, 28, 38), zone('indoors', -4, 4, -22, -18), ZONES[3]];
    expect(new SpawnPlaces(sealed, { collision, nav }, []).useless).toEqual(['sealed', 'indoors']);
  });
});

describe('the population', () => {
  let loader: TestLoader;
  let assets: NpcAssets;
  let scene: THREE.Scene;
  let player: { x: number; z: number };
  let seen: boolean;
  let events: PopulationEvent[];
  const all: NpcPopulation[] = [];

  beforeEach(() => {
    loader = new TestLoader();
    assets = new NpcAssets(loader, false);
    scene = new THREE.Scene();
    player = { x: 0, z: 0 };
    seen = false;
    events = [];
  });
  afterEach(() => all.splice(0).forEach((p) => p.dispose()));

  const make = (changes: Partial<PopulationConfig> = {}) => {
    const population = new NpcPopulation(
      { scene, player: () => player, others: () => [], sees: () => seen, target: () => null, sight: new LineOfSight() },
      new NpcFactory(assets, NPC_IDS, 0),
      new SpawnPlaces(ZONES, { collision, nav }, []),
      populationConfig({ seed: 1, ...changes }),
    );
    population.on((e) => events.push(e));
    all.push(population);
    return population;
  };
  const run = (population: NpcPopulation, seconds: number) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) population.update(DT);
  };
  const opened = async (changes?: Partial<PopulationConfig>) => {
    const population = make(changes);
    await population.initialize();
    run(population, 0.5);
    return population;
  };
  const kinds = (p: NpcPopulation) => p.npcs.map((n) => n.character.definition.id);

  it('brings out the first people, a few in each step', async () => {
    const population = make({ initial: 7, target: 7, perStep: 2 });
    population.update(DT);
    expect(population.count).toBe(0);
    await population.initialize();
    expect(population.count).toBe(0);
    const counts = Array.from({ length: 5 }, () => (population.update(DT), population.count));
    expect(counts).toEqual([2, 4, 6, 7, 7]);
    expect(scene.children).toHaveLength(7);
    expect(new Set(population.npcs.map((n) => n.id)).size).toBe(7);
    for (const n of population.npcs) {
      expect(n.life).toBe('ACTIVE');
      expect(n.character.state).toBe('IDLE');
      expect(population.byId(n.id)).toBe(n);
      expect(n.character.root.position.toArray()).toEqual([n.place.x, n.place.y, n.place.z]);
    }
    expect(events.filter((e) => e.type === 'spawn').map((e) => e.id)).toEqual(population.npcs.map((n) => n.id));
  });

  it('puts them on free ground, apart from each other and from the player', async () => {
    for (let seed = 1; seed <= 12; seed++) {
      const population = await opened({ seed, initial: 12, target: 12 });
      expect(population.count).toBeGreaterThanOrEqual(10);
      for (const { place } of population.npcs) {
        expect(collision.solidAt(place.x, place.z, ROOM)).toBe(false);
        expect(distance(place, player)).toBeGreaterThanOrEqual(POPULATION.playerGap);
        for (const o of population.npcs)
          if (o.place !== place) expect(distance(o.place, place)).toBeGreaterThanOrEqual(POPULATION.gap);
      }
      for (const [name, count] of population.stats().zones)
        expect(count).toBeLessThanOrEqual(ZONES.find((z) => z.name === name)!.most);
      population.dispose();
    }
  });

  it('chooses among all characters, and lets no kind be out too often', async () => {
    const population = await opened({ initial: 12, target: 12, perVariant: 2 });
    const out = kinds(population);
    expect(new Set(out).size).toBe(6);
    for (const id of NPC_IDS) expect(out.filter((k) => k === id).length).toBeLessThanOrEqual(2);
    // Loaded once each, however many are out.
    expect([...loader.asked].sort()).toEqual(NPC_IDS.map((id) => NPC_DEFINITIONS[id].model).sort());
  });

  it('gives each their own joints and movements, but shares what never changes', async () => {
    const population = await opened({ initial: 0, target: 0, minimum: 0 });
    const [a, b] = [population.spawn('lazy')!, population.spawn('lazy')!];
    const mesh = (n: typeof a) => n.character.root.getObjectByName('Body') as THREE.SkinnedMesh;
    expect(mesh(a).skeleton).not.toBe(mesh(b).skeleton);
    expect(mesh(a).geometry.attributes.position).toBe(mesh(b).geometry.attributes.position);
    expect(mesh(a).material).toBe(mesh(b).material);
    a.character.enter('PANIC', 0);
    run(population, 0.3);
    expect([a.character.state, b.character.state]).toEqual(['PANIC', 'IDLE']);
  });

  it('makes the same people for the same seed, and others for another', async () => {
    const look = (p: NpcPopulation) => p.npcs.map((n) => [n.place, n.character.definition.id, n.character.appearance]);
    const [a, b, c] = [await opened({ seed: 4 }), await opened({ seed: 4 }), await opened({ seed: 5 })];
    expect(look(a)).toEqual(look(b));
    expect(look(a)).not.toEqual(look(c));
    // Also when it starts over.
    const first = look(a);
    await a.initialize();
    run(a, 0.5);
    expect(look(a)).toEqual(first);
  });

  it('never has more than the maximum, whoever asks', async () => {
    const population = await opened({ initial: 4, target: 4, minimum: 2, maximum: 6 });
    expect(population.spawnMany(50)).toBe(2);
    run(population, 1);
    expect(population.count).toBe(6);
    expect(population.spawn()).toBeNull();
    expect(population.spawnMany(3)).toBe(0);
    run(population, 60);
    expect(population.count).toBe(6);
    expect(events.at(-1)).toMatchObject({ type: 'failed', reason: 'full' });
  });

  it('takes somebody away at once and for good, and only once', async () => {
    const population = await opened();
    const [npc] = population.npcs;
    const before = population.count;
    const dispose = vi.spyOn(npc.character, 'dispose');
    expect(population.remove(npc.id)).toBe(true);
    expect(population.remove(npc.id)).toBe(false);
    expect(population.despawn(npc.id)).toBe(false);
    expect(dispose).toHaveBeenCalledOnce();
    expect(npc.life).toBe('DISPOSED');
    expect(npc.character.root.parent).toBeNull();
    expect(npc.character.state).toBeNull();
    expect(population.byId(npc.id)).toBeUndefined();
    expect(population.count).toBe(before - 1);
    expect(assets.stats().active).toBe(before - 1);
    expect(population.remove('nobody')).toBe(false);
  });

  it('lets somebody leave with the next step', async () => {
    const population = await opened();
    const [npc] = population.npcs;
    expect(population.despawn(npc.id)).toBe(true);
    expect(population.despawn(npc.id)).toBe(false);
    expect(npc.life).toBe('DESPAWNING');
    expect(population.npcs).not.toContain(npc);
    expect(npc.character.root.parent).toBe(scene);
    population.update(DT);
    expect(npc.life).toBe('DISPOSED');
    expect(npc.character.root.parent).toBeNull();
    expect(events.filter((e) => e.type === 'despawn')).toMatchObject([{ id: npc.id, reason: 'asked' }]);
  });

  it('replaces those who are gone, one at a time, up to the target', async () => {
    const population = await opened({ initial: 6, target: 6, minimum: 3, interval: 2 });
    const ids = population.npcs.map((n) => n.id);
    ids.slice(0, 3).forEach((id) => population.remove(id));
    run(population, 1);
    expect(population.count).toBe(3);
    run(population, 1.2);
    expect(population.count).toBe(4);
    run(population, 10);
    expect(population.count).toBe(6);
    // Nobody gets the number of somebody who left.
    const now = population.npcs.map((n) => n.id);
    expect(now.filter((id) => ids.includes(id))).toHaveLength(3);
  });

  it('hurries when there are fewer than the minimum', async () => {
    const population = await opened({ initial: 6, target: 6, minimum: 5, interval: 2, perStep: 3 });
    population.npcs.slice(0, 5).forEach((n) => population.remove(n.id));
    run(population, 2.1);
    expect(population.count).toBe(4);
  });

  it('brings replacements only where the player does not look', async () => {
    const population = await opened({ interval: 1 });
    const { count } = population;
    population.remove(population.npcs[0].id);
    seen = true;
    run(population, 10);
    expect(population.count).toBe(count - 1);
    seen = false;
    run(population, 2);
    expect(population.count).toBe(count);
  });

  it('sends home whoever is far away, but not right after they came and not before the player\u2019s eyes', async () => {
    const population = await opened({ protection: 5, despawnAt: 45 });
    const { count } = population;
    player = { x: 500, z: 0 };
    run(population, 2);
    expect(population.count).toBe(count);
    seen = true;
    run(population, 5);
    expect(population.count).toBe(count);
    seen = false;
    run(population, 1);
    expect(population.count).toBe(0);
    expect(events.filter((e) => e.type === 'despawn').every((e) => e.reason === 'far')).toBe(true);
    // And back again once there is somebody to see them.
    player = { x: 0, z: 0 };
    run(population, 60);
    expect(population.count).toBe(POPULATION.target);
  });

  it('draws the ink line only round those who are near', async () => {
    const population = await opened({ detailWithin: 6 });
    expect(population.npcs.some((n) => n.character.outlined)).toBe(false);
    const [near, ...others] = population.npcs;
    player = { x: near.place.x + 2, z: near.place.z };
    run(population, 1);
    expect(near.character.outlined).toBe(true);
    for (const n of others) expect(n.character.outlined).toBe(distance(n.place, player) < 6);
    expect(others.some((n) => !n.character.outlined)).toBe(true);
    // It stays with the one it belongs to.
    expect(near.character.root.getObjectByName('Body')!.visible).toBe(true);
  });

  it('goes on without a character whose file is missing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    loader.broken.add(NPC_DEFINITIONS.lazy.model);
    const population = await opened({ initial: 10, target: 10 });
    expect(population.count).toBeGreaterThanOrEqual(8);
    expect(kinds(population)).not.toContain('lazy');
    expect(population.spawn('lazy')).toBeNull();
    expect(events.at(-1)).toMatchObject({ type: 'failed', reason: 'character' });
  });

  it('stays empty, and quiet, when no file can be loaded, and can try again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    NPC_IDS.forEach((id) => loader.broken.add(NPC_DEFINITIONS[id].model));
    const population = await opened();
    run(population, 20);
    expect([population.count, population.open, events.length]).toEqual([0, false, 0]);
    expect(population.spawn()).toBeNull();
    loader.broken.clear();
    await population.initialize();
    run(population, 1);
    expect(population.count).toBeGreaterThan(0);
  });

  it('survives a character that cannot be put together, and leaves nothing of it behind', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const population = await opened({ initial: 0, target: 0, minimum: 0 });
    // The scene refuses it: everything before that has been done.
    const add = vi.spyOn(scene, 'add').mockImplementation(() => {
      throw new Error('no room');
    });
    expect(population.spawn('runner')).toBeNull();
    expect([population.count, population.size, assets.stats().active]).toEqual([0, 0, 0]);
    expect(warn).toHaveBeenCalledOnce();
    add.mockRestore();
    expect(population.spawn('dramatic')).not.toBeNull();
  });

  it('forgets a start that was called off while the files were on their way', async () => {
    const population = make();
    const late = population.initialize();
    population.clear();
    await late;
    run(population, 5);
    expect([population.open, population.count, scene.children.length]).toEqual([false, 0, 0]);
    // Two starts at once are one.
    await Promise.all([population.initialize(), population.initialize()]);
    run(population, 0.5);
    expect(population.count).toBe(POPULATION.initial);
  });

  it('leaves nothing behind after many have come and gone', async () => {
    const population = await opened({ initial: 0, target: 0, minimum: 0, maximum: 12 });
    const freed = { shapes: 0, joints: 0 };
    const made = { shapes: new Set<unknown>(), joints: 0 };
    for (let round = 0; round < 60; round++) {
      population.spawnMany(8);
      run(population, 0.2);
      for (const { character } of population.npcs) {
        const body = character.root.getObjectByName('Body') as THREE.SkinnedMesh;
        if (!made.shapes.has(body.geometry)) body.geometry.addEventListener('dispose', () => freed.shapes++);
        made.shapes.add(body.geometry);
        body.skeleton.computeBoneTexture();
        body.skeleton.boneTexture!.addEventListener('dispose', () => freed.joints++);
        made.joints++;
      }
      population.npcs.forEach((n, i) => (i % 2 ? population.remove(n.id) : population.despawn(n.id)));
      population.update(DT);
    }
    expect(made.joints).toBeGreaterThan(300);
    expect(freed).toEqual({ shapes: made.shapes.size, joints: made.joints });
    expect(scene.children).toHaveLength(0);
    expect(assets.stats()).toMatchObject({ active: 0, looks: 0 });
    // The models are still there for the next ones.
    expect(assets.stats().ready).toHaveLength(6);
    expect(models.size).toBe(6);
    expect(loader.asked).toHaveLength(6);
  });

  it('loads one model after another, so that the game goes on meanwhile', async () => {
    let [now, most] = [0, 0];
    const preload = assets.preload.bind(assets);
    vi.spyOn(assets, 'preload').mockImplementation(async (ids) => {
      now += ids.length;
      most = Math.max(most, now);
      const ready = await preload(ids);
      now -= ids.length;
      return ready;
    });
    const population = make();
    // A start while they are on their way does not load them side by side either.
    await Promise.all([population.preload(), population.initialize()]);
    expect(most).toBe(1);
    expect(loader.asked).toHaveLength(6);
    run(population, 0.5);
    expect(population.count).toBe(POPULATION.initial);
  });

  it('stops loading when the game ends', async () => {
    const population = make();
    const late = population.preload();
    population.dispose();
    await late;
    expect(loader.asked).toHaveLength(1);
  });

  it('loads nothing at all when nobody is wanted', async () => {
    const population = make(crowdOf(0));
    await population.preload();
    await population.initialize();
    run(population, 5);
    expect([loader.asked, population.open, population.spawn()]).toEqual([[], false, null]);
  });

  it('takes everybody along when it ends, and stays ended', async () => {
    const population = await opened();
    const { npcs } = population;
    population.dispose();
    population.dispose();
    expect(npcs.every((n) => n.life === 'DISPOSED')).toBe(true);
    expect([population.count, scene.children.length, assets.stats().active]).toEqual([0, 0, 0]);
    await population.initialize();
    run(population, 1);
    expect([population.open, population.count]).toEqual([false, 0]);
  });

  it('tells how things stand', async () => {
    const population = await opened();
    const stats = population.stats();
    expect(stats).toMatchObject({
      active: POPULATION.initial,
      maximum: POPULATION.maximum,
      spawned: POPULATION.initial,
    });
    expect([...stats.zones.values()].reduce((a, b) => a + b, 0)).toBe(stats.active);
    expect([...stats.variants.values()].reduce((a, b) => a + b, 0)).toBe(stats.active);
    const listener = vi.fn();
    population.on(listener)();
    population.remove(population.npcs[0].id);
    expect(listener).not.toHaveBeenCalled();
    const id: NpcId = 'nervous';
    expect(stats.variants.get(id) ?? 0).toBeLessThanOrEqual(POPULATION.perVariant);
  });
});
