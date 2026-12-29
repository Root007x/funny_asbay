import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LineOfSight } from '../../src/game/ai/LineOfSight';
import type { PlayerPlace, SenseEvent } from '../../src/game/ai/NpcSenses';
import { STATES } from '../../src/game/ai/states';
import { NPC_IDS } from '../../src/game/characters/npc/definitions';
import { NpcAssets } from '../../src/game/characters/npc/NpcAssets';
import type { NpcId } from '../../src/game/characters/npc/types';
import { AI_STATES, NPC_AI, npcAiConfig, type AiState, type NpcAiConfig } from '../../src/game/config/npcAi';
import { populationConfig, type PopulationConfig } from '../../src/game/config/population';
import type { Point } from '../../src/game/core/math';
import { NpcFactory } from '../../src/game/population/NpcFactory';
import { NpcPopulation, type AiEvent } from '../../src/game/population/NpcPopulation';
import { SpawnPlaces } from '../../src/game/population/SpawnPlaces';
import { boxCollider } from '../../src/game/world/collision/colliders';
import { CollisionWorld } from '../../src/game/world/collision/CollisionWorld';
import { NavGrid } from '../../src/game/world/NavGrid';
import type { SpawnZone } from '../../src/game/world/spawnZones';
import { models, readModels, TestLoader } from './npcModelFiles';

const DT = 1 / 60;
/** Longer than the cooldown. */
const MOMENT = 0.3;
beforeAll(readModels);

/** A house in the middle of an open square, and a cell too small to walk in. */
const collision = new CollisionWorld(
  [boxCollider('building', 0, 0, 10, 4), boxCollider('wall', 30, 28, 0.5, 5)],
  [{ x0: 5, x1: 20, z0: -20, z1: 20, y: 0.15 }],
);
const nav = new NavGrid({ x0: -40, x1: 40, z0: -40, z1: 40 }, (x, z) => collision.solidAt(x, z, 0.5));
const zone = (name: string, x0: number, x1: number, z0: number, z1: number): SpawnZone => ({
  ...{ name, x0, x1, z0, z1, most: 12, weight: 1, yaw: 0 },
});
const SQUARE = [zone('square', -15, 15, -12, 12)];
const NOOK = [zone('nook', 24, 25.5, 24, 25.5)];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

let assets: NpcAssets;
let scene: THREE.Scene;
let events: AiEvent[];
let player: Point;
/** The player as those see them who look out for them. */
let target: PlayerPlace | null;
let sight: LineOfSight;
let sensed: SenseEvent[];
const all: NpcPopulation[] = [];
beforeEach(() => {
  assets = new NpcAssets(new TestLoader(), false);
  scene = new THREE.Scene();
  events = [];
  player = { x: 0, z: 30 };
  target = null;
  sight = new LineOfSight();
  sensed = [];
});
afterEach(() => {
  all.splice(0).forEach((p) => p.dispose());
  collision.dynamic = [];
  vi.restoreAllMocks();
});

async function open(ai: Partial<NpcAiConfig> = {}, changes: Partial<PopulationConfig> = {}, zones = SQUARE) {
  const population = new NpcPopulation(
    { scene, player: () => player, others: () => [], sees: () => false, target: () => target, sight },
    new NpcFactory(assets, NPC_IDS, 0),
    new SpawnPlaces(zones, { collision, nav }, []),
    populationConfig({ seed: 1, playerGap: 5, reach: 60, despawnAt: 90, ...changes }),
    npcAiConfig(ai),
  );
  population.onState((e) => events.push(e));
  population.onSense((e) => sensed.push(e));
  all.push(population);
  await population.initialize();
  return population;
}
const run = (population: NpcPopulation, seconds: number, dt = DT, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    population.update(dt);
    each?.();
  }
};
/** One person who stays where they are until told, and in each state until told, for they do not mind the player. */
async function one(kind: NpcId = 'nervous', ai: Partial<NpcAiConfig> = {}) {
  const population = await open({ patrol: false, ...ai }, { initial: 0, target: 0, minimum: 0 });
  const npc = population.spawn(kind)!;
  npc.brain.context.senses.attentive = false;
  run(population, MOMENT);
  const go = (...states: AiState[]) =>
    states.forEach((to) => {
      expect(npc.brain.request(to), `${npc.brain.state} to ${to}`).toBe(true);
      run(population, MOMENT);
    });
  return { population, npc, brain: npc.brain, go };
}
/** Puts the player beside somebody, for whom that is a reason to run. */
const beside = ({ x, z }: Point) => (target = { x: x + 3, y: 0, z, yaw: 0 });
/** The way to each state from IDLE. */
const WAY: Readonly<Record<AiState, readonly AiState[]>> = {
  IDLE: [],
  PATROL: ['PATROL'],
  ALERT: ['ALERT'],
  PANIC: ['ALERT', 'PANIC'],
  FLEE: ['ALERT', 'FLEE'],
  HIDE: ['ALERT', 'FLEE', 'HIDE'],
  REACT: ['REACT'],
};

describe('the settings of the mind', () => {
  it('hold a state for every name, and the table that was asked for', () => {
    expect(Object.keys(STATES).sort()).toEqual([...AI_STATES].sort());
    expect(NPC_AI.transitions).toEqual({
      IDLE: ['PATROL', 'ALERT', 'REACT'],
      PATROL: ['IDLE', 'ALERT', 'REACT'],
      ALERT: ['PANIC', 'FLEE', 'IDLE'],
      PANIC: ['FLEE', 'HIDE', 'REACT'],
      FLEE: ['HIDE', 'PANIC', 'REACT', 'IDLE'],
      HIDE: ['ALERT', 'FLEE', 'IDLE'],
      REACT: ['IDLE', 'PANIC', 'FLEE'],
    });
  });

  it.each<[Partial<NpcAiConfig>, string]>([
    [{ transitions: { ...NPC_AI.transitions, REACT: ['PANIC'] } }, 'REACT cannot go back to IDLE'],
    [{ transitions: { ...NPC_AI.transitions, PATROL: [] } }, 'PATROL cannot go back to IDLE'],
    [{ transitions: { ...NPC_AI.transitions, HIDE: ['HIDE', 'IDLE'] } }, 'HIDE leads to itself'],
    [{ transitions: { ...NPC_AI.transitions, IDLE: ['DANCE' as AiState] } }, 'DANCE'],
    [{ alertNext: 'HIDE' }, 'ALERT cannot go on to HIDE'],
    [{ restMin: 9, restMax: 2 }, 'restMin'],
    [{ legMin: 9, legMax: 2 }, 'legMin'],
    [{ cooldown: -1 }, 'cooldown'],
    [{ reactTime: NaN }, 'reactTime'],
    [{ notices: { HIDE: { at: 50, to: 'PANIC' } } }, 'HIDE cannot go on to PANIC'],
    [{ notices: { IDLE: { at: 120, to: 'ALERT' } } }, 'IDLE'],
    [{ calmAt: 30 }, 'calmAt'],
    [{ sensesOf: { lazy: { fov: -1 } } }, 'fov'],
  ])('refuse %o', (changes, words) => {
    expect(() => npcAiConfig(changes)).toThrow(words);
  });
});

describe('the mind of each person', () => {
  it('is their own, and begins in IDLE', async () => {
    const population = await open({}, { initial: 12, target: 12 });
    run(population, 0.2);
    const minds = population.npcs.map((n) => n.brain);
    expect(minds).toHaveLength(12);
    expect(new Set(minds).size).toBe(12);
    expect(new Set(minds.map((b) => b.context)).size).toBe(12);
    for (const b of minds) expect([b.state, b.previous]).toEqual(['IDLE', null]);
  });

  it('changes without touching anybody else\u2019s', async () => {
    const population = await open({ patrol: false }, { initial: 6, target: 6 });
    run(population, 0.5);
    const [a, b, ...rest] = population.npcs;
    a.brain.request('ALERT');
    b.brain.request('REACT');
    run(population, MOMENT);
    a.brain.request('PANIC');
    run(population, MOMENT);
    expect([a.brain.state, a.character.state]).toEqual(['PANIC', 'PANIC']);
    expect([b.brain.state, b.character.state]).toEqual(['REACT', 'REACTION']);
    for (const n of rest) expect([n.brain.state, n.character.state]).toEqual(['IDLE', 'IDLE']);
  });

  it('can reach everything it needs, and knows where the player is only when it asks', async () => {
    const { npc, brain, population } = await one('dramatic');
    const { context } = brain;
    expect(context.id).toBe(npc.id);
    expect(context.character).toBe(npc.character);
    expect(context.character.root.parent).toBe(scene);
    expect(context.character.definition.id).toBe('dramatic');
    expect(context.body).toBe(npc.body);
    expect(context.spawn).toBe(npc.place);
    expect(context.config.cooldown).toBe(NPC_AI.cooldown);
    expect([context.state, context.previous]).toEqual(['IDLE', null]);
    expect(context.player()).toBeNull();
    run(population, 5);
    expect(brain.state).toBe('IDLE');
    expect(events).toEqual([]);
    target = { x: 3, y: 0, z: 4, yaw: 1 };
    expect(context.player()).toBe(target);
  });

  it('goes every way that the table allows, and no other', async () => {
    for (const from of AI_STATES)
      for (const to of AI_STATES) {
        // Long enough that no state ends by itself meanwhile.
        const { population, npc, brain, go } = await one('runner', { alertTime: 9, reactTime: 9 });
        // Without a way to go a patrol would be over at once.
        brain.followRoute([npc.body, { x: npc.body.x + 5, z: npc.body.z }]);
        go(...WAY[from]);
        expect(brain.state).toBe(from);
        const before = brain.previous;
        const allowed = NPC_AI.transitions[from].includes(to);
        expect(brain.can(to), `${from} to ${to}`).toBe(allowed);
        expect(brain.request(to), `${from} to ${to}`).toBe(allowed);
        expect([brain.state, brain.previous]).toEqual(allowed ? [to, from] : [from, before]);
        if (!allowed) expect(events.at(-1)).toMatchObject({ type: 'refused', id: npc.id, from, to });
        population.dispose();
      }
  });

  it('is asked nothing more once somebody goes', async () => {
    const { population, npc, brain, go } = await one();
    go('ALERT');
    const update = vi.spyOn(brain, 'update');
    population.despawn(npc.id);
    expect(brain.state).toBeNull();
    expect(brain.request('PANIC')).toBe(false);
    run(population, 1);
    expect(update).not.toHaveBeenCalled();
    npc.update(DT);
    expect(update).not.toHaveBeenCalled();
    expect(npc.life).toBe('DISPOSED');
  });

  it('may be the reason that somebody goes', async () => {
    const { population, npc, go } = await one();
    population.onState((e) => e.type === 'change' && e.to === 'PANIC' && population.remove(e.id));
    const animate = vi.spyOn(npc.character, 'update');
    go('ALERT');
    animate.mockClear();
    npc.brain.request('PANIC');
    run(population, 1);
    expect([npc.life, population.count]).toEqual(['DISPOSED', 0]);
    expect(animate).not.toHaveBeenCalled();
  });

  it('leaves nothing behind after thousands of changes and hundreds of people', async () => {
    const { population, npc, brain } = await one();
    const children = npc.character.root.children.length;
    for (let i = 0; i < 600; i++) {
      brain.request(brain.state === 'IDLE' ? 'ALERT' : brain.state === 'ALERT' ? 'FLEE' : 'IDLE');
      run(population, 0.2);
    }
    expect(events.filter((e) => e.type === 'change').length).toBeGreaterThan(500);
    expect(brain.history.length).toBeLessThanOrEqual(12);
    expect(npc.character.root.children).toHaveLength(children);
    population.remove(npc.id);
    for (let i = 0; i < 40; i++) {
      population.spawnMany(6);
      run(population, 0.2);
      population.npcs.forEach((n) => (n.brain.request('ALERT'), population.remove(n.id)));
    }
    expect([scene.children.length, assets.stats().active, assets.stats().looks]).toEqual([0, 0, 0]);
  });
});

describe('the clips of the states', () => {
  it.each(NPC_IDS)('of "%s" are the real ones', async (id) => {
    for (const [state, clip] of Object.entries({
      ...{ IDLE: 'IDLE', PATROL: 'WALK', ALERT: 'REACTION', PANIC: 'PANIC', FLEE: 'RUN', HIDE: 'HIDE' },
      REACT: 'REACTION',
    })) {
      const { population, npc, brain, go } = await one(id);
      brain.followRoute([npc.body, { x: npc.body.x + 8, z: npc.body.z }]);
      beside(npc.body);
      go(...WAY[state as AiState]);
      expect([brain.state, npc.character.state]).toEqual([state, clip]);
      population.dispose();
    }
  });

  it('are not started again in every step', async () => {
    const { population, npc, brain, go } = await one();
    go('ALERT', 'PANIC');
    const enter = vi.spyOn(npc.character, 'enter');
    run(population, 5);
    expect(brain.state).toBe('PANIC');
    expect(enter).not.toHaveBeenCalled();
  });

  it('are replaced by the next best when the model lacks them, and by nothing when it has none', async () => {
    const { npc, brain, go } = await one('lazy');
    beside(npc.body);
    const { animation } = npc.character;
    const real = animation.enter.bind(animation);
    const has = (...clips: string[]) =>
      vi
        .spyOn(animation, 'enter')
        .mockImplementation((state, ...rest) => clips.includes(state) && real(state, ...rest));
    has('IDLE', 'RUN');
    go('ALERT');
    expect(npc.character.state).toBe('IDLE');
    go('PANIC');
    expect(npc.character.state).toBe('IDLE');
    go('FLEE');
    expect(npc.character.state).toBe('RUN');
    go('HIDE');
    expect(npc.character.state).toBe('IDLE');
    has();
    go('FLEE', 'PANIC', 'REACT', 'IDLE');
    expect(brain.state).toBe('IDLE');
  });

  it('do not walk on the spot when somebody was startled on their way', async () => {
    const { population, npc, brain, go } = await one('nervous', { alertTime: 4 });
    brain.followRoute([npc.body, { x: npc.body.x + 9, z: npc.body.z }]);
    go('PATROL', 'ALERT');
    const at = { ...npc.body };
    // The clip lasts 1.4 seconds, the state longer.
    run(population, 2.5);
    expect([brain.state, npc.character.state]).toEqual(['ALERT', 'IDLE']);
    expect(distance(npc.body, at)).toBe(0);
  });
});

describe('the times of the states', () => {
  it.each([1 / 30, 1 / 60, 1 / 144])('are the same with steps of %f seconds', async (dt) => {
    const { population, brain } = await one('nervous', { alertTime: 1.5 });
    brain.request('ALERT');
    let took = 0;
    run(population, 3, dt, () => (took += brain.state === 'ALERT' ? dt : 0));
    expect(took).toBeGreaterThan(1.5 - 2 * dt);
    expect(took).toBeLessThan(1.5 + 2 * dt);
    expect(brain.state).toBe('IDLE');
  });

  it('start again with every entry', async () => {
    const { population, brain, go } = await one('nervous', { alertTime: 1 });
    go('ALERT');
    run(population, 0.5);
    go('FLEE', 'IDLE', 'ALERT');
    run(population, 0.6);
    expect(brain.state).toBe('ALERT');
    run(population, 0.2);
    expect(brain.state).toBe('IDLE');
  });

  it.each([1 / 30, 1 / 60, 1 / 144])('end with the clip, never showing another in between, at %f', async (dt) => {
    const { population, npc, brain, go } = await one('dramatic');
    beside(npc.body);
    go('ALERT', 'FLEE');
    brain.request('REACT');
    const shown = new Set<string>();
    run(population, 3, dt, () => shown.add(`${brain.state} ${npc.character.state}`));
    expect([...shown]).toEqual(['REACT REACTION', 'FLEE RUN']);
  });

  it('last as long as the clip unless told otherwise', async () => {
    const { population, brain } = await one('dramatic');
    brain.request('REACT');
    // The clip has 2.2 seconds, of which the last 0.2 already go over into the next.
    run(population, 1.9);
    expect(brain.state).toBe('REACT');
    run(population, 0.2);
    expect(brain.state).toBe('IDLE');
    run(population, MOMENT);
    brain.request('REACT', { duration: 0.5 });
    run(population, 0.6);
    expect(brain.state).toBe('IDLE');
  });

  it('let an alert lead on to a panic, if one wants that', async () => {
    const usual = await one('nervous', { alertTime: 0.5, alertNext: 'PANIC' });
    usual.brain.request('ALERT');
    run(usual.population, 0.7);
    expect(usual.brain.state).toBe('PANIC');
    // Or only this time.
    const { population, brain } = await one('nervous', { alertTime: 0.5 });
    brain.request('ALERT', { next: 'FLEE' });
    run(population, 0.7);
    expect(brain.state).toBe('FLEE');
  });

  it('refuse a change right after another', async () => {
    const { population, brain } = await one();
    expect(brain.request('ALERT')).toBe(true);
    expect(brain.request('PANIC')).toBe(false);
    expect(events.at(-1)).toMatchObject({ type: 'refused', reason: 'soon' });
    run(population, NPC_AI.cooldown + DT);
    expect(brain.request('PANIC')).toBe(true);
  });
});

describe('a reaction', () => {
  it('leads back to a panic or an escape, with the same orders, and else to IDLE', async () => {
    const target = { x: 7, z: 8 };
    const { population, brain, go } = await one('nervous', { reactTime: 0.5 });
    go('ALERT');
    brain.request('FLEE', { target });
    run(population, MOMENT);
    expect(brain.context.data.FLEE).toEqual({ target });
    brain.request('REACT');
    run(population, 0.6);
    expect([brain.state, brain.previous]).toEqual(['FLEE', 'REACT']);
    expect(brain.context.data.FLEE).toEqual({ target });
    run(population, MOMENT);
    go('PANIC');
    brain.request('REACT');
    run(population, 0.6);
    expect(brain.state).toBe('PANIC');
    run(population, MOMENT);
    // Another escape is another escape.
    go('FLEE');
    expect(brain.context.data.FLEE).toEqual({});
  });

  it('on a walk ends in IDLE, for the table knows no way back', async () => {
    const { population, npc, brain, go } = await one('nervous', { reactTime: 0.5 });
    brain.followRoute([npc.body, { x: npc.body.x + 9, z: npc.body.z }]);
    go('PATROL', 'REACT');
    run(population, 0.4);
    expect(brain.state).toBe('IDLE');
  });
});

describe('orders for an escape', () => {
  it('can change on the way, and a place to hide is kept for later', async () => {
    const { population, npc, brain, go } = await one();
    Object.assign(npc.body, { x: 12, z: -10, px: 12, pz: -10 });
    go('ALERT');
    brain.request('FLEE', { target: { x: 12, z: 0 } });
    brain.direct({ target: { x: 0, z: -10 }, next: 'HIDE' });
    expect(brain.context.data.FLEE).toEqual({ target: { x: 0, z: -10 }, next: 'HIDE' });
    run(population, 6);
    expect(brain.state).toBe('HIDE');
    expect(distance(npc.body, { x: 0, z: -10 })).toBeLessThan(1.5);
    const at = { ...npc.body };
    brain.direct({ spot: { x: 5, z: 6 } });
    run(population, 30);
    expect(brain.context.data.HIDE).toEqual({ spot: { x: 5, z: 6 } });
    expect([brain.state, distance(npc.body, at)]).toEqual(['HIDE', 0]);
  });

  it('are not needed: without a reason to run, nobody runs', async () => {
    const { population, npc, brain, go } = await one();
    const at = { ...npc.body };
    go('ALERT', 'PANIC');
    run(population, 3);
    expect(brain.state).toBe('PANIC');
    go('FLEE');
    run(population, 3);
    expect([brain.state, npc.character.state, distance(npc.body, at)]).toEqual(['FLEE', 'IDLE', 0]);
    // Whoever minds the player again finds nobody there, and calms down.
    brain.context.senses.attentive = true;
    run(population, 0.5);
    expect(brain.state).toBe('IDLE');
  });
});

describe('a patrol', () => {
  it('goes round obstacles never entering them, at the pace of its steps, and ends in IDLE', async () => {
    const population = await open({ restMin: 0.5, restMax: 2 }, { initial: 8, target: 8 });
    run(population, 0.2);
    const home = new Map(population.npcs.map((n) => [n.id, { ...n.body }]));
    const walked = new Map<string, number>();
    const last = new Map<string, Point>();
    run(population, 90, DT, () => {
      for (const n of population.npcs) {
        const { x, z } = n.body;
        const before = last.get(n.id) ?? { x, z };
        const step = distance(before, n.body);
        expect(collision.solidAt(x, z, 0.49)).toBe(false);
        expect(Math.abs(x) <= 15.01 && Math.abs(z) <= 12.01).toBe(true);
        const fastest = n.character.animation.speedOf('WALK') * n.brain.context.manners.pace.walk * DT;
        expect(step).toBeLessThan(fastest * 1.01 + 1e-9);
        if (n.brain.state !== 'PATROL') expect(step).toBe(0);
        walked.set(n.id, (walked.get(n.id) ?? 0) + step);
        last.set(n.id, { x, z });
      }
    });
    expect(home.size).toBe(8);
    expect([...walked.values()].filter((d) => d > 5).length).toBeGreaterThanOrEqual(7);
    const changes = events.filter((e) => e.type === 'change');
    expect(changes.some((e) => e.from === 'IDLE' && e.to === 'PATROL')).toBe(true);
    expect(changes.some((e) => e.from === 'PATROL' && e.to === 'IDLE')).toBe(true);
    expect(events.filter((e) => e.type === 'refused')).toEqual([]);
  });

  it('visits its points in turn, and the other way round the next time', async () => {
    const { population, npc, brain, go } = await one('runner');
    const { x } = npc.body;
    const side = x > 0 ? -1 : 1;
    // Along the free edge of the square.
    const stops = [{ x, z: 10 }, { x: x + side * 4, z: 10 }, { x: x + side * 4, z: 8 }]; // prettier-ignore
    Object.assign(npc.body, { x, z: 10, px: x, pz: 10 });
    brain.followRoute(stops);
    const reached: number[] = [];
    const watch = () => stops.forEach((s, i) => distance(s, npc.body) < 0.2 && reached.at(-1) !== i && reached.push(i));
    go('PATROL');
    run(population, 12, DT, watch);
    expect(brain.state).toBe('IDLE');
    go('PATROL');
    run(population, 12, DT, watch);
    expect(reached.filter((s, i) => s !== reached[i - 1])).toEqual([0, 1, 2, 1, 0].slice(reached[0]));
    expect(brain.state).toBe('IDLE');
  });

  it('faces where it goes, and stands at the height of the paving', async () => {
    const { population, npc, brain, go } = await one('runner');
    Object.assign(npc.body, { x: 2, z: 10, px: 2, pz: 10, y: 0, py: 0, yaw: -1 });
    brain.followRoute([npc.body, { x: 9, z: 10 }]);
    go('PATROL');
    let highest = 0;
    run(population, 1.7, DT, () => (highest = Math.max(highest, npc.body.y - npc.body.py)));
    expect(npc.body.yaw).toBeCloseTo(Math.PI / 2, 1);
    run(population, 5);
    expect(npc.body.x).toBeGreaterThan(8.7);
    expect(npc.body.y).toBeCloseTo(0.15);
    // Up the step, not onto it in one jump.
    expect(highest).toBeLessThan(0.05);
    population.draw(1);
    expect(npc.character.root.position.toArray()).toEqual([npc.body.x, npc.body.y, npc.body.z]);
  });

  it('gives up at something put in its way, and goes back the next time', async () => {
    const { population, npc, brain, go } = await one('runner');
    Object.assign(npc.body, { x: -8, z: 10, px: -8, pz: 10 });
    brain.followRoute([{ x: -8, z: 10 }, { x: 2, z: 10 }]); // prettier-ignore
    collision.dynamic = [{ x: -4, z: 10, r: 1 }];
    go('PATROL');
    run(population, 6);
    expect(brain.state).toBe('IDLE');
    expect(npc.body.x).toBeLessThan(-5.4);
    go('PATROL');
    run(population, 4);
    expect(npc.body.x).toBeCloseTo(-8, 0);
  });

  it('stops before others instead of walking through them', async () => {
    const population = await open({ patrol: false }, { initial: 0, target: 0, minimum: 0 });
    const [a, b] = [population.spawn('runner')!, population.spawn('lazy')!];
    run(population, MOMENT);
    Object.assign(a.body, { x: -8, z: 10, px: -8, pz: 10 });
    Object.assign(b.body, { x: -2, z: 10, px: -2, pz: 10 });
    a.brain.followRoute([{ x: -8, z: 10 }, { x: 3, z: 10 }]); // prettier-ignore
    a.brain.request('PATROL');
    let nearest = 99;
    run(population, 8, DT, () => (nearest = Math.min(nearest, distance(a.body, b.body))));
    expect(nearest).toBeGreaterThan(1);
    expect(nearest).toBeLessThan(2);
    expect(a.brain.state).toBe('IDLE');
  });

  it('without a way to go stands still, and nobody chooses it', async () => {
    const population = await open(
      { restMin: 0.2, restMax: 0.5 },
      { initial: 1, target: 1, minimum: 0, playerGap: 1 },
      NOOK,
    );
    run(population, 10);
    const [npc] = population.npcs;
    const at = { ...npc.body };
    expect(npc.brain.context.patrol.stops.length).toBeLessThan(2);
    expect(events).toEqual([]);
    // Told to all the same, they are back at once.
    expect(npc.brain.request('PATROL')).toBe(true);
    run(population, 1);
    expect([npc.brain.state, distance(npc.body, at)]).toEqual(['IDLE', 0]);
  });

  it('is the same for the same seed', async () => {
    const walk = async (seed: number) => {
      const population = await open({ restMin: 0.5, restMax: 2 }, { seed });
      run(population, 20);
      return population.npcs.map(({ body, brain }) => [body.x, body.z, brain.state]);
    };
    const first = await walk(3);
    expect(await walk(3)).toEqual(first);
    expect(await walk(4)).not.toEqual(first);
    expect(models.size).toBe(6);
  });

  it('is drawn between two steps', async () => {
    const { population, npc, brain, go } = await one('runner');
    Object.assign(npc.body, { x: 12, z: -8, px: 12, pz: -8, yaw: 0 });
    brain.followRoute([npc.body, { x: 12, z: 8 }]);
    go('PATROL');
    run(population, 0.6);
    const { x, z, px, pz } = npc.body;
    expect(Math.hypot(x - px, z - pz)).toBeGreaterThan(0.01);
    population.draw(0.5);
    expect(npc.character.root.position.z).toBeCloseTo((z + pz) / 2, 6);
  });
});

describe('noticing the player', () => {
  /** Somebody in the open who looks along +z, with nothing in the way until something is registered. */
  async function watcher(kind: NpcId = 'nervous', ai: Partial<NpcAiConfig> = {}) {
    const found = await one(kind, ai);
    found.brain.context.senses.attentive = true;
    Object.assign(found.npc.body, { x: 12, z: -10, px: 12, pz: -10, y: 0, yaw: 0, pyaw: 0 });
    const see = (distance: number, side = 0) => (target = { x: 12 + side, y: 0, z: -10 + distance, yaw: 0 });
    /** The states they go through, with the awareness at each change. */
    const way = (seconds: number) => {
      const seen: [AiState | null, number][] = [];
      run(found.population, seconds, DT, () => {
        const { state, context } = found.brain;
        if (seen.at(-1)?.[0] !== state) seen.push([state, context.senses.awareness]);
      });
      return seen;
    };
    return { ...found, see, way };
  }

  it('leads from IDLE to an alert and on to a panic, each at its threshold', async () => {
    const { see, way, brain, npc } = await watcher();
    see(9);
    const seen = way(1);
    for (let i = 0; i < 300 && brain.state !== 'PANIC'; i++)
      seen.push(...way(DT).filter(([state]) => state !== seen.at(-1)![0]));
    expect(seen.map(([state]) => state)).toEqual(['IDLE', 'ALERT', 'PANIC']);
    expect(seen[1][1]).toBeGreaterThanOrEqual(NPC_AI.notices.IDLE!.at);
    expect(seen[1][1]).toBeLessThan(NPC_AI.notices.IDLE!.at + 4);
    expect(seen[2][1]).toBeGreaterThanOrEqual(NPC_AI.notices.ALERT!.at);
    expect(npc.character.state).toBe('PANIC');
    // They run all the same, for they do not know that nobody is there any more, and then calm down.
    target = null;
    expect(way(20).map(([state]) => state)).toEqual(['PANIC', 'FLEE', 'IDLE']);
    expect(brain.context.senses.awareness).toBe(0);
    expect(events.filter((e) => e.type === 'refused')).toEqual([]);
    expect(events).toHaveLength(4);
  });

  it('stops a walk', async () => {
    const { see, way, brain, npc } = await watcher();
    brain.followRoute([npc.body, { x: 12, z: 11 }]);
    expect(brain.request('PATROL')).toBe(true);
    way(0.5);
    see(12);
    expect(way(1.2).map(([state]) => state)).toEqual(['PATROL', 'ALERT']);
    const { x, z } = npc.body;
    way(0.5);
    expect(npc.body).toMatchObject({ x, z });
  });

  it('keeps an alert going while they are still wary, and then lets them calm down', async () => {
    const { see, way, brain } = await watcher('nervous');
    see(9);
    for (let i = 0; i < 120 && brain.state !== 'ALERT'; i++) way(DT);
    expect(brain.state).toBe('ALERT');
    way(0.2);
    target = null;
    const { awareness } = brain.context.senses;
    const seen = way(20);
    expect(seen.map(([state]) => state)).toEqual(['ALERT', 'IDLE']);
    // Longer than the clip: awareness decides.
    expect(brain.history.at(-1)!.after).toBeGreaterThan(1.4);
    expect(awareness).toBeGreaterThan(21);
    expect(seen[1][1]).toBeLessThanOrEqual(NPC_AI.calmAt);
  });

  it('does not happen after a mere glimpse', async () => {
    const { see, way, brain } = await watcher('lazy');
    see(9);
    way(0.3);
    target = null;
    way(5);
    expect(brain.state).toBe('IDLE');
    expect(sensed.map((e) => e.type)).toContain('PLAYER_VISIBLE');
    expect(events).toEqual([]);
  });

  it('does not happen through a wall, behind their back or from afar', async () => {
    const { see, way, brain } = await watcher();
    const shape = new THREE.BoxGeometry(20, 3, 0.3).translate(12, 1.5, -5);
    const letGo = sight.block(new THREE.Mesh(shape, new THREE.MeshBasicMaterial()));
    see(9);
    way(4);
    see(-6);
    way(4);
    see(30);
    way(4);
    expect(brain.state).toBe('IDLE');
    expect(brain.context.senses.awareness).toBe(0);
    see(9);
    letGo();
    expect(way(4).map(([state]) => state)).toContain('PANIC');
  });

  it('is quicker for some than for others', async () => {
    const times: Partial<Record<NpcId, number>> = {};
    for (const kind of NPC_IDS) {
      const { see, way, brain, population } = await watcher(kind);
      see(9);
      for (times[kind] = 0; brain.state !== 'PANIC' && times[kind] < 15; times[kind] += DT) way(DT);
      population.dispose();
    }
    expect(times.nervous).toBeLessThan(times.overconfident!);
    expect(times.overconfident).toBeLessThan(times.lazy!);
    expect(times.lazy).toBeLessThan(6);
  });

  it('waits for the cooldown without asking in vain, however fast awareness rises', async () => {
    const { see, way, brain } = await watcher();
    brain.context.senses.configure({ rise: 9000 });
    see(5);
    expect(way(0.4).map(([state]) => state)).toEqual(['IDLE', 'ALERT', 'PANIC']);
    expect(brain.history.at(-1)!.after).toBeGreaterThanOrEqual(NPC_AI.cooldown);
    expect(events.map((e) => e.type)).toEqual(['change', 'change']);
  });

  it('is up to each of them', async () => {
    const population = await open({ patrol: false }, { initial: 3, target: 3, minimum: 3 });
    run(population, MOMENT);
    const [a, b, c] = population.npcs;
    Object.assign(a.body, { x: 12, z: -10, yaw: 0 });
    Object.assign(b.body, { x: 14, z: 4, yaw: Math.PI });
    Object.assign(c.body, { x: 10, z: 4, yaw: 0 });
    target = { x: 12, y: 0, z: -2, yaw: 0 };
    run(population, 8);
    const panicked = events.filter((e) => e.type === 'change' && e.to === 'PANIC').map((e) => e.id);
    expect(new Set(panicked)).toEqual(new Set([a.id, b.id]));
    expect(c.brain.history).toEqual([]);
    expect(new Set(sensed.map((e) => e.id))).toEqual(new Set([a.id, b.id]));
  });

  it('ends when somebody goes, even if an event is the reason', async () => {
    const { population, npc, see, way, brain } = await watcher();
    see(3);
    population.onSense(() => population.remove(npc.id));
    way(2);
    expect(sensed).toHaveLength(1);
    expect(brain.state).toBeNull();
    const { rays } = sight;
    npc.update(DT);
    npc.brain.update(1);
    expect(sight.rays).toBe(rays);
    expect(population.count).toBe(0);
  });

  it('leaves alone who is told not to look, and whoever asks for states by hand', async () => {
    const { see, way, brain, npc, go } = await watcher();
    see(5);
    brain.context.senses.attentive = false;
    way(3);
    go('ALERT', 'FLEE', 'HIDE', 'IDLE');
    expect(sensed).toEqual([]);
    Object.assign(npc.body, { x: 12, z: -10, yaw: 0 });
    brain.context.senses.attentive = true;
    for (let i = 0; i < 600 && brain.state !== 'PANIC'; i++) way(DT);
    way(0.2);
    expect(brain.request('HIDE')).toBe(true);
    way(0.1);
    expect(brain.state).toBe('HIDE');
    // The player looks straight at them, so it does not help for long; but nothing was refused on the way.
    way(2);
    expect(brain.history.map(({ from, to }) => `${from}>${to}`)).toContain('HIDE>ALERT');
    expect(events.filter((e) => e.type === 'refused')).toEqual([]);
  });

  it('gives times since the start of the street', async () => {
    const { see, way, population } = await watcher();
    const before = population.time;
    way(1);
    see(9);
    way(0.5);
    expect(sensed[0].at).toBeGreaterThan(before + 1);
    expect(sensed[0].at).toBeLessThan(before + 1.3);
  });
});
