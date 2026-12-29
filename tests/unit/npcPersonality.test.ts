import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LineOfSight } from '../../src/game/ai/LineOfSight';
import type { PlayerPlace } from '../../src/game/ai/NpcSenses';
import { NPC_DEFINITIONS, NPC_IDS } from '../../src/game/characters/npc/definitions';
import { GESTURE_NAMES } from '../../src/game/characters/npc/gestures';
import { NpcAssets } from '../../src/game/characters/npc/NpcAssets';
import type { NpcId, NpcState } from '../../src/game/characters/npc/types';
import { npcAiConfig, type AiState, type NpcAiConfig } from '../../src/game/config/npcAi';
import {
  PERSONALITIES,
  PERSONALITY_IDS,
  personalityConfig,
  type PersonalityProfile,
} from '../../src/game/config/npcPersonality';
import { populationConfig, type PopulationConfig } from '../../src/game/config/population';
import type { Point } from '../../src/game/core/math';
import { NpcFactory } from '../../src/game/population/NpcFactory';
import { NpcPopulation, type AiEvent } from '../../src/game/population/NpcPopulation';
import { SpawnPlaces } from '../../src/game/population/SpawnPlaces';
import type { StreetNpc } from '../../src/game/population/StreetNpc';
import { boxCollider } from '../../src/game/world/collision/colliders';
import { CollisionWorld } from '../../src/game/world/collision/CollisionWorld';
import { NavGrid } from '../../src/game/world/NavGrid';
import { readModels, TestLoader } from './npcModelFiles';

const DT = 1 / 60;
beforeAll(readModels);

/** An open square of 120 by 120 with a wall round it. */
const SIDE = 60;
const wall = (x: number, z: number, w: number, d: number) => boxCollider('wall', x, z, w, d);
const collision = new CollisionWorld([
  ...[wall(0, SIDE + 2, 130, 4), wall(0, -SIDE - 2, 130, 4), wall(SIDE + 2, 0, 4, 130), wall(-SIDE - 2, 0, 4, 130)],
]);
const nav = new NavGrid({ x0: -62, x1: 62, z0: -62, z1: 62 }, (x, z) => collision.solidAt(x, z, 0.5));
const SQUARE = [{ name: 'square', x0: -50, x1: 50, z0: -50, z1: 50, most: 20, weight: 1, yaw: 0 }];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

let player: PlayerPlace | null;
let events: AiEvent[];
let seen: boolean;
const all: NpcPopulation[] = [];
beforeEach(() => {
  player = null;
  events = [];
  seen = true;
});
afterEach(() => {
  all.splice(0).forEach((p) => p.dispose());
  vi.restoreAllMocks();
});

async function street(ai: Partial<NpcAiConfig> = {}, changes: Partial<PopulationConfig> = {}) {
  const population = new NpcPopulation(
    {
      ...{ scene: new THREE.Scene(), others: () => [], sees: () => seen, sight: new LineOfSight() },
      ...{ player: () => player ?? { x: 0, z: 0 }, target: () => player },
    },
    new NpcFactory(new NpcAssets(new TestLoader(), false), NPC_IDS, 0),
    new SpawnPlaces(SQUARE, { collision, nav }, []),
    populationConfig({
      ...{ seed: 1, playerGap: 0, gap: 0, reach: 190, despawnAt: 199, detailWithin: 150 },
      ...{ initial: 0, target: 0, minimum: 0, maximum: 14, perVariant: 9, ...changes },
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
    Object.assign(npc.body, { ...at, px: at.x, pz: at.z, yaw, pyaw: yaw });
    return npc;
  };
  return { population, run, put };
}
const threat = (x: number, z: number): PlayerPlace => (player = { x, y: 0, z, yaw: 0 });
/** The player stays this far behind somebody. */
const follow = (npc: StreetNpc, behind: number) => () => {
  const { x, z, yaw } = npc.body;
  threat(x - Math.sin(yaw) * behind, z - Math.cos(yaw) * behind);
};
/** How often something becomes true. */
const counter = (test: () => boolean) => {
  let [was, count, time] = [false, 0, 0];
  const look = () => {
    const now = test();
    if (now && !was) count++;
    if (now) time += DT;
    was = now;
  };
  return { look, count: () => count, time: () => time };
};
/** Leads somebody to FLEE at once. */
const scare = (npc: StreetNpc, run: (seconds: number) => void) => {
  run(0.2);
  if (npc.brain.state === 'IDLE') npc.brain.request('ALERT');
  run(0.2);
  if (npc.brain.state !== 'FLEE') npc.brain.request('FLEE');
  expect(npc.brain.state).toBe('FLEE');
};

describe('the personalities', () => {
  it('are six, one for each character, each unlike the others', () => {
    expect(PERSONALITY_IDS).toEqual(['nervous', 'overconfident', 'lazy', 'dramatic', 'confused', 'fastRunner']);
    expect(NPC_IDS.map((id) => NPC_DEFINITIONS[id].personality)).toEqual(PERSONALITY_IDS);
    for (const id of PERSONALITY_IDS) {
      const profile = personalityConfig(id);
      expect(profile.id).toBe(id);
      expect(profile.displayName).toMatch(/^[\u0980-\u09ff ]+$/);
      expect(Object.keys(profile.idleGestures).length).toBeGreaterThanOrEqual(2);
      for (const name of Object.keys(profile.idleGestures)) expect(GESTURE_NAMES).toContain(name);
    }
    const said = PERSONALITY_IDS.map((id) => JSON.stringify({ ...PERSONALITIES[id], id: 0, displayName: 0 }));
    expect(new Set(said).size).toBe(6);
  });

  it('are what they are called', () => {
    const { nervous, overconfident, lazy, dramatic, confused, fastRunner } = PERSONALITIES;
    const everybody = Object.values(PERSONALITIES);
    const most = (
      key: 'panicIntensity' | 'glances' | 'lookBacks' | 'gestures' | 'headTilt' | 'composure' | 'runSpeed',
    ) => [...everybody].sort((a, b) => b[key] - a[key])[0];
    expect(nervous.reactionDelay[1]).toBeLessThan(0.2);
    expect(fastRunner.reactionDelay[1]).toBeLessThan(0.35);
    for (const slow of [overconfident, lazy, confused]) expect(slow.reactionDelay[0]).toBeGreaterThan(0.5);
    expect(nervous.panicIntensity).toBeGreaterThan(0.8);
    expect(most('panicIntensity')).toBe(dramatic);
    expect(most('composure')).toBe(overconfident);
    expect(most('lookBacks')).toBe(fastRunner);
    expect(most('gestures')).toBe(dramatic);
    expect(most('headTilt')).toBe(confused);
    expect(most('runSpeed')).toBe(fastRunner);
    expect(Math.min(...everybody.map((p) => p.walkSpeed))).toBe(lazy.walkSpeed);
    expect(confused.turning.wrongWay).toBeGreaterThan(0.2);
    expect(overconfident.faces.notice).toBe('CONFIDENT');
  });

  it.each<[Partial<PersonalityProfile>, string]>([
    [{ reactionDelay: [1, 0.5] }, 'reactionDelay'],
    [{ reactionDelay: [0, 9] }, 'reactionDelay'],
    [{ lookBackTime: [-1, 1] }, 'lookBackTime'],
    [{ panicIntensity: 2 }, 'panicIntensity'],
    [{ whims: -0.1 }, 'whims'],
    [{ variation: 0.6 }, 'variation'],
    [{ runSpeed: 0 }, 'runSpeed'],
    [{ idleSpeed: NaN }, 'idleSpeed'],
    [{ lookBacks: 90 }, 'lookBacks'],
    [{ idleGestures: { shrug: -1 } }, 'shrug'],
    [{ idleGestures: { dance: 1 } as never }, 'dance'],
    [{ noticeGesture: 'dance' as never }, 'dance'],
    [{ turning: { lean: 0.1, wrongWay: 3, facesPlayer: false } }, 'wrongWay'],
  ])('refuse %o', (changes, words) => {
    expect(() => personalityConfig('lazy', changes)).toThrow(words);
    expect(() => npcAiConfig({ personalityOf: { lazy: changes } })).toThrow(words);
  });

  it('can be changed for one character, by the definition or by the settings', async () => {
    const lazy = NPC_DEFINITIONS.lazy;
    const own = { ...lazy, manner: { composure: 7, gestures: 1 } };
    const assets = new NpcAssets(new TestLoader(), false, { lazy: own });
    const population = new NpcPopulation(
      {
        ...{ scene: new THREE.Scene(), others: () => [], sees: () => true, sight: new LineOfSight() },
        ...{ player: () => ({ x: 0, z: 0 }), target: () => null },
      },
      new NpcFactory(assets, ['lazy'], 0),
      new SpawnPlaces(SQUARE, { collision, nav }, []),
      populationConfig({ seed: 1, initial: 0, target: 0, minimum: 0, reach: 190, despawnAt: 199 }),
      npcAiConfig({ personalityOf: { lazy: { gestures: 2 } } }),
    );
    all.push(population);
    await population.initialize();
    const { profile } = population.spawn('lazy')!.brain.context.manners;
    expect(profile).toMatchObject({ id: 'lazy', composure: 7, gestures: 2, glances: PERSONALITIES.lazy.glances });
    expect(PERSONALITIES.lazy.composure).not.toBe(7);
  });
});

describe('reacting to the player', () => {
  /** Seconds from ALERT to the start of the clip, to PANIC and to the first step. */
  const reaction = async (kind: NpcId, seconds = 8) => {
    const { run, put } = await street();
    const npc = put(kind, { x: 0, z: 0 });
    threat(0, 7);
    const at = { alert: 0, start: 0, panic: 0, run: 0 };
    const gestures = new Set<string>();
    let t = 0;
    run(seconds, () => {
      t += DT;
      const { state, context } = npc.brain;
      if (state === 'ALERT') at.alert ||= t;
      if (state === 'ALERT' && npc.character.body.gesture) gestures.add(npc.character.body.gesture);
      if (npc.character.state === 'REACTION') at.start ||= t;
      if (state === 'PANIC') at.panic ||= t;
      if (context.mover.speed > 0.5) at.run ||= t;
    });
    return { npc, gestures, delay: at.start - at.alert, toPanic: at.panic - at.alert, toRun: at.run - at.alert };
  };

  it('takes each as long as it suits them', async () => {
    const by = {} as Record<NpcId, Awaited<ReturnType<typeof reaction>>>;
    for (const kind of NPC_IDS) by[kind] = await reaction(kind);
    for (const kind of NPC_IDS) {
      const [least, most] = PERSONALITIES[NPC_DEFINITIONS[kind].personality].reactionDelay;
      expect(by[kind].delay, kind).toBeGreaterThan(least - DT * 2);
      expect(by[kind].delay, kind).toBeLessThan(most + DT * 3);
      // Not before they have even started.
      expect(by[kind].toPanic, kind).toBeGreaterThan(by[kind].delay - DT);
      expect(by[kind].toRun, kind).toBeGreaterThan(0);
    }
    expect(by.nervous.toRun).toBeLessThan(1.6);
    expect(by.runner.toRun).toBeLessThan(2.2);
    for (const slow of ['overconfident', 'lazy', 'confused'] as const) {
      expect(by[slow].toRun, slow).toBeGreaterThan(by.nervous.toRun * 1.5);
      expect(by[slow].toRun, slow).toBeGreaterThan(by.runner.toRun * 1.3);
      expect(by[slow].toRun, slow).toBeLessThan(7);
    }
    expect([...by.overconfident.gestures]).toEqual(['comeOn']);
    expect([...by.nervous.gestures]).toEqual([]);
  });

  it('shows on their faces, and their heads turn to the player', async () => {
    const { run, put } = await street();
    const npc = put('confused', { x: 0, z: 0 });
    threat(6, 6);
    run(4, () => npc.brain.state === 'ALERT' && npc.brain.context.wait > 0 && npc.brain.context.wait < 0.2);
    // Again, up to the middle of the delay.
    const other = put('confused', { x: 0, z: 20 });
    threat(5, 25);
    let [looked, eyes] = [0, 0];
    run(2, () => {
      if (other.brain.state !== 'ALERT' || other.brain.context.wait > 0.1 || looked) return;
      expect(other.character.expression).toBe('CONFUSED');
      expect(other.character.body.looking).toBe(true);
      other.character.root.updateWorldMatrix(true, true);
      const head = other.character.root.getObjectByName('head')!.getWorldQuaternion(new THREE.Quaternion());
      const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(head);
      looked = Math.atan2(ahead.x, ahead.z);
      eyes = other.character.root.getObjectByName('pupilL')!.position.x;
    });
    // The player is at 45 degrees to the left.
    expect(looked).toBeGreaterThan(0.4);
    expect(looked).toBeLessThan(1.1);
    expect(eyes).toBeGreaterThan(0.02);
  });

  it('is no panic before it has sunk in, however near the player is', async () => {
    const { run, put } = await street();
    const npc = put('overconfident', { x: 0, z: 0 });
    threat(0, 1.6);
    const order: string[] = [];
    let sure = 0;
    run(5, () => {
      const { state, context } = npc.brain;
      if (state === 'ALERT' && context.wait > 0) sure = Math.max(sure, context.senses.awareness);
      const now = `${state} ${npc.character.state}`;
      if (order.at(-1) !== now) order.push(now);
    });
    // They had long seen all there was to see.
    expect(sure).toBeGreaterThan(95);
    expect(order.slice(0, 4)).toEqual(['IDLE IDLE', 'ALERT IDLE', 'ALERT REACTION', 'PANIC PANIC']);
  });

  it('is at once for whoever is told to', async () => {
    const { run, put } = await street();
    const npc = put('lazy', { x: 0, z: 0 });
    run(0.3);
    npc.brain.request('ALERT');
    expect(npc.character.state).toBe('REACTION');
    run(0.3);
    npc.brain.request('IDLE');
    run(0.3);
    npc.brain.request('ALERT', { delay: 0.5 });
    expect(npc.character.state).toBe('IDLE');
    run(0.4);
    expect(npc.character.state).toBe('IDLE');
    run(0.2);
    expect(npc.character.state).toBe('REACTION');
  });

  it('turns the bold ones round to the player first, and the confused sometimes the wrong way', async () => {
    const { run, put } = await street({
      personalityOf: { confused: { turning: { lean: 0, wrongWay: 1, facesPlayer: false } } },
    });
    const bold = put('overconfident', { x: 0, z: 0 }, 0.9);
    threat(0, 6);
    run(1.2);
    expect(bold.brain.state).toBe('ALERT');
    expect(Math.abs(bold.body.yaw)).toBeLessThan(0.15);
    const lost = put('confused', { x: 30, z: 0 }, 0.8);
    threat(30, 7);
    let nearest = 9;
    run(7, () => {
      if (lost.brain.state === 'PANIC') nearest = Math.min(nearest, Math.abs(lost.body.yaw));
    });
    // Toward the player; and away from there in the end.
    expect(nearest).toBeLessThan(0.2);
    expect(distance(lost.body, player!)).toBeGreaterThan(12);
  });
});

describe('running away', () => {
  /** What somebody shows while the player keeps behind them. */
  const chase = async (kind: NpcId, behind: number, seconds = 40, ai: Partial<NpcAiConfig> = {}) => {
    const { run, put } = await street(ai);
    const npc = put(kind, { x: 0, z: 0 });
    const keep = follow(npc, behind);
    keep();
    scare(npc, run);
    const shows = (state: NpcState) => counter(() => npc.character.state === state && npc.brain.state === 'FLEE');
    const [back, panic, running] = [shows('LOOK_BACK'), shows('PANIC'), shows('RUN')];
    const sure = counter(() => npc.character.state === 'LOOK_BACK' && npc.character.expression === 'CONFIDENT');
    let first = 0;
    let [t, playing, moving] = [0, 0, 0];
    run(seconds, () => {
      t += DT;
      keep();
      for (const c of [back, panic, running, sure]) c.look();
      if (npc.character.state === 'PANIC') first ||= t;
      if (npc.character.state !== 'RUN' || npc.brain.context.mover.speed < 3) return;
      playing += npc.character.animation.playback * npc.character.animation.speedOf('RUN');
      moving += npc.brain.context.mover.speed;
    });
    return { npc, back, panic, running, sure, first, ratio: playing / moving };
  };

  it('has them look back, as often as it suits them, and never for long', async () => {
    const looks = {} as Record<NpcId, number>;
    // Far enough for no panic, near enough that they run on.
    for (const kind of NPC_IDS) {
      const { back, running } = await chase(kind, kind === 'lazy' ? 9 : 13);
      looks[kind] = back.count();
      const [, most] = PERSONALITIES[NPC_DEFINITIONS[kind].personality].lookBackTime;
      expect(back.count(), kind).toBeGreaterThan(0);
      expect(back.time() / back.count(), kind).toBeLessThan(most + 0.1);
      expect(running.time(), kind).toBeGreaterThan(back.time());
    }
    expect(looks.runner).toBeGreaterThan(looks.lazy * 2);
    expect(looks.nervous).toBeGreaterThan(looks.lazy);
  });

  it('has them throw their arms up when the player is near, some more than others', async () => {
    const by = {} as Record<NpcId, Awaited<ReturnType<typeof chase>>>;
    for (const kind of NPC_IDS) by[kind] = await chase(kind, 4.5, 24);
    expect(by.dramatic.panic.time()).toBeGreaterThan(by.lazy.panic.time() * 1.5);
    expect(by.nervous.panic.time()).toBeGreaterThan(by.runner.panic.time() * 1.5);
    expect(by.nervous.first).toBeLessThan(1);
    // Keeps his countenance for a while, and then does not.
    expect(by.overconfident.first).toBeGreaterThan(PERSONALITIES.overconfident.composure * 0.6);
    expect(by.overconfident.sure.count()).toBeGreaterThan(0);
    const { panic, back } = await chase('nervous', 13.5, 15);
    expect(panic.count()).toBe(0);
    expect(back.count()).toBeGreaterThan(0);
  });

  it('keeps the steps of the clip in time with the ground', async () => {
    for (const kind of NPC_IDS) expect((await chase(kind, 12, 8)).ratio, kind).toBeCloseTo(1, 1);
  });

  it('goes on without clips for looking back and panic: the head turns instead', async () => {
    const { run, put } = await street();
    const npc = put('runner', { x: 0, z: 0 });
    const { animation, body } = npc.character;
    Object.assign(animation, { available: animation.available.filter((s) => s !== 'LOOK_BACK' && s !== 'PANIC') });
    const real = animation.enter.bind(animation);
    vi.spyOn(animation, 'enter').mockImplementation((state, ...rest) =>
      animation.available.includes(state) ? real(state, ...rest) : false,
    );
    const keep = follow(npc, 6);
    keep();
    scare(npc, run);
    const looks = counter(() => body.looking);
    const clips = new Set<NpcState | null>();
    run(20, () => {
      keep();
      looks.look();
      if (npc.brain.context.mover.speed > 4) clips.add(npc.character.state);
    });
    expect(clips).toEqual(new Set(['RUN']));
    expect(looks.count()).toBeGreaterThan(2);
    expect(looks.time() / looks.count()).toBeLessThan(1.5);
  });

  it('lets the lazy one stop for breath now and then, and go on; the nervous one never does', async () => {
    const stops = async (kind: NpcId) => {
      const { run, put } = await street();
      const npc = put(kind, { x: 0, z: 0 });
      const keep = follow(npc, 8);
      keep();
      scare(npc, run);
      const { mover, escape } = npc.brain.context;
      const rests = counter(() => escape.status === 'hesitating' && mover.speed === 0);
      let [longest, shortest, still] = [0, 9, 0];
      run(60, () => {
        keep();
        rests.look();
        if (mover.speed && still) shortest = Math.min(shortest, still);
        still = mover.speed ? 0 : still + DT;
        longest = Math.max(longest, still);
      });
      return { count: rests.count(), longest, shortest };
    };
    const lazy = await stops('lazy');
    expect(lazy.count).toBeGreaterThanOrEqual(2);
    expect(lazy.count).toBeLessThan(12);
    // They stand for as long as they are meant to; braking does not count.
    expect(lazy.shortest).toBeGreaterThan(0.4);
    expect(lazy.longest).toBeLessThan(1.5);
    expect((await stops('nervous')).count).toBe(0);
  });

  it('ends in relief, and that passes', async () => {
    const { run, put } = await street();
    const npc = put('nervous', { x: 0, z: 0 });
    threat(0, -5);
    scare(npc, run);
    let relieved = 0;
    const gestures = new Set<string | null>();
    run(25, () => {
      if (npc.character.expression !== 'RELIEVED') return;
      expect(npc.brain.state).toBe('IDLE');
      relieved += DT;
      gestures.add(npc.character.body.gesture);
    });
    expect(npc.brain.state).toBe('IDLE');
    expect(gestures).toContain('wipeBrow');
    expect(relieved).toBeGreaterThan(1.5);
    expect(relieved).toBeLessThan(3);
    expect(npc.character.expression).toBeNull();
  });

  it('takes the breath away, and it comes back', async () => {
    const { run, put } = await street();
    const npc = put('runner', { x: 0, z: 0 });
    run(1);
    const { manner } = npc.character.body;
    const rested = { ...manner };
    expect(rested.breath).toBeGreaterThan(0);
    const keep = follow(npc, 8);
    keep();
    scare(npc, run);
    run(6, keep);
    expect(manner.breath).toBeGreaterThan(rested.breath * 2);
    expect(manner.breathRate).toBeGreaterThan(rested.breathRate * 2);
    player = null;
    run(16);
    expect(manner.breath).toBeCloseTo(rested.breath, 3);
  });

  it('leans them into their turns, the dramatic one most of all', async () => {
    const leaning = async (kind: NpcId) => {
      const { run, put } = await street();
      const npc = put(kind, { x: 0, z: 0 });
      const keep = follow(npc, 6);
      keep();
      scare(npc, run);
      let [most, wrong] = [0, 0];
      run(20, () => {
        keep();
        const { lean } = npc.character.body.manner;
        // Turning left is positive, and so is leaning right.
        if (lean * (npc.body.yaw - npc.body.pyaw) > 1e-9) wrong++;
        most = Math.max(most, Math.abs(lean));
      });
      expect(wrong, kind).toBe(0);
      expect(most, kind).toBeLessThan(0.33);
      return most;
    };
    const dramatic = await leaning('dramatic');
    expect(dramatic).toBeGreaterThan(0.12);
    expect(dramatic).toBeGreaterThan((await leaning('lazy')) * 2);
  });

  it('makes them tremble before it, as far as they are the kind', async () => {
    const { run, put } = await street();
    const [wild, tame] = [put('dramatic', { x: 0, z: 0 }), put('lazy', { x: 9, z: 0 })];
    run(0.3);
    const shiver = (npc: StreetNpc) => npc.character.body.manner.shiver;
    expect(shiver(wild)).toBe(0);
    for (const npc of [wild, tame]) npc.brain.request('ALERT');
    run(0.3);
    for (const npc of [wild, tame]) npc.brain.request('PANIC');
    run(0.2);
    expect(shiver(tame)).toBeGreaterThan(0);
    expect(shiver(wild)).toBeGreaterThan(shiver(tame) * 2);
    for (const npc of [wild, tame]) npc.brain.request('FLEE');
    run(0.3);
    expect([shiver(wild), shiver(tame)]).toEqual([0, 0]);
  });

  it('goes at the pace of the person', async () => {
    const { population, run, put } = await street();
    const people = [0, 1, 2].map((i) => put('runner', { x: 5 + i * 3, z: 0 }, Math.PI));
    const fastest = people.map(() => 0);
    threat(8, -5);
    run(5, () => people.forEach((n, i) => (fastest[i] = Math.max(fastest[i], n.brain.context.mover.speed))));
    people.forEach((npc, i) => {
      const { movement, manners } = npc.brain.context;
      expect(movement.topSpeed).toBeCloseTo(population.ai.movementOf.runner!.topSpeed! * manners.pace.run, 6);
      expect(fastest[i]).toBeCloseTo(movement.topSpeed, 1);
    });
  });
});

describe('standing about', () => {
  const idle = async (kind: NpcId, seconds = 120, ai: Partial<NpcAiConfig> = {}) => {
    const { run, put } = await street(ai);
    const npc = put(kind, { x: 0, z: 0 });
    const { body } = npc.character;
    const made = new Map<string, number>();
    let last: string | null = null;
    const looks = counter(() => body.looking);
    run(seconds, () => {
      looks.look();
      if (body.gesture && body.gesture !== last) made.set(body.gesture, (made.get(body.gesture) ?? 0) + 1);
      last = body.gesture;
    });
    return { npc, made, looks: looks.count(), acts: [...made.values()].reduce((a, b) => a + b, 0) };
  };

  it('is full of the small acts of each personality, and not too full', async () => {
    const by = {} as Record<NpcId, Awaited<ReturnType<typeof idle>>>;
    for (const kind of NPC_IDS) {
      by[kind] = await idle(kind);
      const { gestures, glances, idleGestures } = PERSONALITIES[NPC_DEFINITIONS[kind].personality];
      expect(by[kind].acts, kind).toBeGreaterThan(gestures * 2 * 0.5);
      expect(by[kind].acts, kind).toBeLessThan(gestures * 2 * 1.4 + 1);
      expect(by[kind].looks, kind).toBeGreaterThan(glances * 2 * 0.4);
      expect(by[kind].looks, kind).toBeLessThan(glances * 2 * 1.4 + 1);
      const own = [...by[kind].made].filter(([name]) => name in idleGestures).reduce((n, [, count]) => n + count, 0);
      expect(own / by[kind].acts, kind).toBeGreaterThan(0.6);
    }
    expect(by.dramatic.acts).toBeGreaterThan(by.lazy.acts);
    expect(by.nervous.looks).toBeGreaterThan(by.overconfident.looks);
  });

  it('plays the clip at the pace of the person', async () => {
    const { npc: lazy } = await idle('lazy', 1);
    const { npc: runner } = await idle('runner', 1);
    expect(lazy.character.animation.playback).toBeLessThan(0.95);
    expect(runner.character.animation.playback).toBeGreaterThan(1.05);
  });

  it('goes on between walks, also for those who seldom do anything', async () => {
    const { run, put } = await street({ patrol: true, restMin: 3, restMax: 5 });
    const npc = put('lazy', { x: 0, z: 0 });
    npc.brain.followRoute([npc.body, { x: 4, z: 0 }]);
    const { body } = npc.character;
    const [acts, walks] = [counter(() => body.gesture !== null), counter(() => npc.brain.state === 'PATROL')];
    run(120, () => {
      acts.look();
      walks.look();
      // Whoever walks swings their arms.
      if (npc.brain.state === 'PATROL' && npc.brain.elapsed > 0.3) expect(body.gesture).toBeNull();
    });
    expect(walks.count()).toBeGreaterThan(8);
    expect(acts.count()).toBeGreaterThanOrEqual(3);
  });

  it('can be still', async () => {
    const { made, looks } = await idle('dramatic', 30, { personalityOf: { dramatic: { gestures: 0, glances: 0 } } });
    expect([made.size, looks]).toEqual([0, 0]);
  });

  it('and walking go at the pace of the person, with the steps on the ground', async () => {
    const { run, put } = await street();
    const speeds = (['lazy', 'runner'] as const).map((kind, i) => {
      const npc = put(kind, { x: 0, z: i * 6 }, Math.PI / 2);
      npc.brain.followRoute([npc.body, { x: 40, z: i * 6 }]);
      run(0.3);
      npc.brain.request('PATROL');
      run(2);
      const { animation } = npc.character;
      expect(npc.character.state).toBe('WALK');
      expect(animation.playback * animation.speedOf('WALK')).toBeCloseTo(npc.brain.context.mover.speed, 1);
      return animation.playback;
    });
    expect(speeds[0]).toBeLessThan(1);
    expect(speeds[1]).toBeGreaterThan(1);
  });
});

describe('chance', () => {
  /** Everything one sees of somebody, step by step. */
  const film = async (seed: number, kinds: readonly NpcId[], seconds = 25) => {
    const { population, run, put } = await street({}, { seed });
    const people = kinds.map((kind, i) => put(kind, { x: i * 4, z: 0 }));
    const said: string[][] = people.map(() => []);
    let t = 0;
    run(seconds, () => {
      t += DT;
      if (t > seconds / 2 && !player) threat(4, -6);
      people.forEach(({ character, brain }, i) => {
        const { body, animation, state, expression } = character;
        const now = [brain.state, state, expression, body.gesture, body.looking, animation.playback.toFixed(3)].join();
        if (said[i].at(-1)?.split('@')[0] !== now) said[i].push(`${now}@${t.toFixed(2)}`);
      });
    });
    return { said, population };
  };

  it('is the same with the same seed, and other with another', async () => {
    const [a, b, c] = [await film(5, NPC_IDS), (player = null, await film(5, NPC_IDS)), (player = null, await film(6, NPC_IDS))]; // prettier-ignore
    expect(b.said).toEqual(a.said);
    expect(c.said).not.toEqual(a.said);
  });

  it('is of each person: two of a kind do not move together', async () => {
    const { said, population } = await film(9, ['nervous', 'nervous', 'nervous']);
    expect(new Set(said.map((s) => s.join('|'))).size).toBe(3);
    const paces = population.npcs.map((n) => n.brain.context.manners.pace);
    for (const key of ['idle', 'walk', 'run'] as const) {
      expect(new Set(paces.map((p) => p[key])).size).toBe(3);
      const { variation, runSpeed, walkSpeed, idleSpeed } = PERSONALITIES.nervous;
      const usual = { idle: idleSpeed, walk: walkSpeed, run: runSpeed }[key];
      for (const p of paces) expect(Math.abs(p[key] / usual - 1)).toBeLessThanOrEqual(variation + 1e-9);
    }
    // Not at the same moments either.
    const moments = said.map((s) => s.slice(1).map((line) => line.split('@')[1]));
    const shared = moments[0].filter((m) => moments[1].includes(m)).length;
    expect(shared).toBeLessThan(moments[0].length / 2);
  });

  it('with different personalities at once, each keeps to their own', async () => {
    const { population } = await film(3, ['lazy', 'runner', 'overconfident', 'nervous'], 6);
    const manners = population.npcs.map((n) => n.brain.context.manners);
    expect(new Set(manners).size).toBe(4);
    expect(manners.map((m) => m.profile.id)).toEqual(['lazy', 'fastRunner', 'overconfident', 'nervous']);
    expect(new Set(population.npcs.map((n) => n.character.animation)).size).toBe(4);
  });
});

describe('nobody is stuck in their part', () => {
  it.each(NPC_IDS)('whatever happens, "%s" gets through every state and back to IDLE', async (kind) => {
    const { run, put } = await street({}, { seed: 11 });
    const npc = put(kind, { x: 0, z: 0 });
    const been = new Set<AiState | null>();
    const longest = new Map<AiState | null, number>();
    const look = () => {
      const { state, elapsed } = npc.brain;
      been.add(state);
      longest.set(state, Math.max(longest.get(state) ?? 0, elapsed));
    };
    for (let round = 0; round < 6; round++) {
      // Comes from another side each time, stays a while, and goes.
      const angle = round * 1.9;
      const { x, z } = npc.body;
      const p = threat(x + Math.sin(angle) * 6, z + Math.cos(angle) * 6);
      run(7, () => {
        const d = Math.max(1e-6, distance(p, npc.body));
        if (d > 5)
          Object.assign(p, { x: p.x + ((npc.body.x - p.x) / d) * 4 * DT, z: p.z + ((npc.body.z - p.z) / d) * 4 * DT });
        look();
      });
      player = null;
      run(16, look);
      expect(npc.brain.state, `round ${round}`).toBe('IDLE');
      Object.assign(npc.body, { x: 0, z: 0, px: 0, pz: 0 });
    }
    expect(been).toEqual(new Set(['IDLE', 'ALERT', 'PANIC', 'FLEE']));
    expect(longest.get('ALERT')).toBeLessThan(8);
    expect(longest.get('PANIC')).toBeLessThan(2.5);
    expect(events.filter((e) => e.type === 'refused')).toEqual([]);
  });
});

describe('those who are far away', () => {
  /** Updates of the figure in a second. */
  const often = (npc: StreetNpc, run: (seconds: number) => void) => {
    const update = vi.spyOn(npc.character, 'update');
    run(1);
    const { calls } = update.mock;
    const time = calls.reduce((sum, [dt]) => sum + dt, 0);
    update.mockRestore();
    return { count: calls.length, time };
  };

  it('are moved less often, for the same time, and in full again when one comes near', async () => {
    const { run, put } = await street({}, { detailWithin: 20 });
    const [near, far] = [put('lazy', { x: 0, z: 5 }), put('lazy', { x: 45, z: 0 })];
    run(1);
    expect(often(near, run).count).toBe(60);
    const seldom = often(far, run);
    expect(seldom.count).toBe(30);
    expect(seldom.time).toBeCloseTo(1, 1);
    seen = false;
    run(1);
    expect(often(far, run).count).toBe(15);
    // Close behind the camera their shadows can still be seen.
    expect(often(near, run).count).toBe(60);
    Object.assign(far.body, { x: 8, z: 0 });
    run(1);
    expect(often(far, run).count).toBe(60);
  });

  it('never show the end of a clip before the state that it belongs to is over', async () => {
    const { population, run, put } = await street({}, { detailWithin: 20 });
    seen = false;
    for (const kind of NPC_IDS)
      for (let phase = 0; phase < 4; phase++) {
        const npc = put(kind, { x: 45, z: 0 });
        npc.turn = phase;
        run(1);
        npc.brain.request('REACT');
        const shown = new Set<string>();
        run(3, () => shown.add(`${npc.brain.state} ${npc.character.state}`));
        expect([...shown], `${kind} ${phase}`).toEqual(['REACT REACTION', 'IDLE IDLE']);
        population.remove(npc.id);
        run(DT);
      }
  });

  it('do not all move in the same step', async () => {
    const { run, put } = await street({}, { detailWithin: 20 });
    const people = Array.from({ length: 8 }, (_, i) => put(NPC_IDS[i % 6], { x: 40, z: i * 2 }));
    run(1);
    const spies = people.map((n) => vi.spyOn(n.character, 'update'));
    run(DT);
    const moved = spies.filter((s) => s.mock.calls.length).length;
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(8);
  });

  it('and those who have gone are not moved at all', async () => {
    const { population, run, put } = await street();
    const npc = put('dramatic', { x: 0, z: 0 });
    run(1);
    npc.character.body.perform('despair');
    const { character } = npc;
    const [update, manners] = [vi.spyOn(character, 'update'), vi.spyOn(npc.brain.context.manners, 'update')];
    const enter = vi.spyOn(character, 'enter');
    population.remove(npc.id);
    run(2);
    npc.update(DT);
    expect([update, manners, enter].map((s) => s.mock.calls.length)).toEqual([0, 0, 0]);
  });
});
