import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LineOfSight } from '../../src/game/ai/LineOfSight';
import { NpcSenses, type PlayerPlace, type SenseEvent } from '../../src/game/ai/NpcSenses';
import { NPC_IDS } from '../../src/game/characters/npc/definitions';
import type { AiState } from '../../src/game/config/npcAi';
import { NPC_SENSES, SENSES_OF, sensesConfig, type SensesConfig } from '../../src/game/config/npcSenses';

const DT = 1 / 60;
const RADIANS = Math.PI / 180;

/** Somebody at the origin who looks along +z, and a player to put anywhere. */
function somebody(changes: Partial<SensesConfig> = {}, stagger = 0) {
  const events: SenseEvent[] = [];
  const sight = new LineOfSight();
  const s = {
    events,
    sight,
    body: { x: 0, y: 0, z: 0, yaw: 0 },
    player: null as PlayerPlace | null,
    state: 'IDLE' as AiState,
    time: 0,
    tell: (event: SenseEvent) => void events.push(event),
    /** Puts the player `distance` away, `degrees` to the side of straight ahead. */
    put(distance: number, degrees = 0) {
      const a = s.body.yaw + degrees * RADIANS;
      const { x, z } = s.body;
      s.player = { x: x + Math.sin(a) * distance, y: 0, z: z + Math.cos(a) * distance, yaw: 0 };
    },
    run(seconds: number, dt = DT, each?: () => void) {
      for (let i = 0; i < Math.round(seconds / dt); i++) {
        s.time += dt;
        senses.update(dt);
        each?.();
      }
    },
    /** What they make of the player right there. */
    look(distance: number, degrees = 0) {
      s.put(distance, degrees);
      s.run(1);
      const { inVision, visible, close } = senses.now;
      return { inVision, visible, close };
    },
    types: () => events.map((e) => e.type),
  };
  const senses = new NpcSenses({
    ...{ id: 'npc-7', body: s.body, eyes: 1.7, sight, stagger },
    config: sensesConfig({}, changes),
    player: () => s.player,
    state: () => s.state,
    clock: () => s.time,
    tell: (event) => s.tell(event),
  });
  return Object.assign(s, { senses });
}
const wall = (z: number, w = 30, h = 3) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3).translate(0, h / 2, z), new THREE.MeshBasicMaterial());

const SEEN = { inVision: true, visible: true };
const UNSEEN = { inVision: false, visible: false, close: false };

describe('where the player is noticed', () => {
  it('in front, but not behind, too far, or behind a wall', () => {
    const s = somebody();
    expect(s.look(10)).toEqual({ ...SEEN, close: false });
    expect(s.look(6, 180)).toEqual(UNSEEN);
    expect(s.look(NPC_SENSES.range + 0.1)).toEqual(UNSEEN);
    expect(s.look(NPC_SENSES.range - 0.1)).toEqual({ ...SEEN, close: false });
    s.sight.block(wall(5));
    expect(s.look(10)).toEqual({ inVision: true, visible: false, close: false });
    expect(s.look(4)).toEqual({ ...SEEN, close: false });
  });

  it.each([0, 1, 2.5, Math.PI, -2, 7, -20])('within the angle and not beyond it, facing %f', (yaw) => {
    const s = somebody({ fov: 110 });
    Object.assign(s.body, { yaw, x: -12, z: 8 });
    for (const side of [-1, 1]) {
      expect(s.look(9, side * 54)).toEqual({ ...SEEN, close: false });
      expect(s.look(9, side * 56)).toEqual(UNSEEN);
    }
  });

  it('when they turn round, or when the player walks into view', () => {
    const s = somebody();
    s.put(8, 180);
    s.run(1);
    expect(s.senses.now.visible).toBe(false);
    s.body.yaw = Math.PI;
    s.run(0.5);
    expect(s.senses.now.visible).toBe(true);
    expect(s.look(8, 90)).toEqual(UNSEEN);
    expect(s.look(8, 40)).toEqual({ ...SEEN, close: false });
  });

  it('very close on every side, but not through a wall', () => {
    const s = somebody();
    expect(s.look(NPC_SENSES.closeRange - 0.2, 180)).toEqual({ ...SEEN, close: true });
    expect(s.look(NPC_SENSES.closeRange + 0.5, 180)).toEqual(UNSEEN);
    // In the very same place: one can walk through them.
    expect(s.look(0)).toEqual({ ...SEEN, close: true });
    s.sight.block(wall(1));
    expect(s.look(2)).toEqual({ inVision: true, visible: false, close: false });
  });

  it('whichever way the player looks', () => {
    const s = somebody();
    for (const yaw of [0, 1.5, 3, -2]) {
      s.put(8);
      s.player!.yaw = yaw;
      s.run(0.5);
      expect(s.senses.now.visible).toBe(true);
    }
  });

  it('by the chest: over a low wall, and in the air over a higher one', () => {
    const s = somebody();
    s.sight.block(wall(5, 30, 1.2));
    expect(s.look(10).visible).toBe(true);
    s.sight.block(wall(5, 30, 1.9));
    expect(s.look(10).visible).toBe(false);
    s.player!.y = 1.5;
    s.run(0.5);
    expect(s.senses.now.visible).toBe(true);
  });

  it('farther once alarmed, but never beyond the most', () => {
    const s = somebody({ range: 12, alertRange: 20, maxRange: 18 });
    expect(s.look(15).visible).toBe(false);
    s.state = 'ALERT';
    expect(s.look(15).visible).toBe(true);
    expect(s.look(19).visible).toBe(false);
  });

  it('not at all while there is no player, or while told not to look', () => {
    const s = somebody();
    s.run(1);
    expect(s.senses.now).toMatchObject(UNSEEN);
    expect(s.events).toEqual([]);
    s.look(8);
    s.player = null;
    s.run(0.3);
    expect(s.senses.now).toMatchObject(UNSEEN);
    expect(s.types().slice(-2)).toEqual(['PLAYER_LOST', 'PLAYER_LEFT_VISION']);
    expect(s.look(8).visible).toBe(true);
    s.senses.attentive = false;
    expect(s.look(8).visible).toBe(false);
  });
});

describe('awareness', () => {
  it('rises while the player is seen and falls afterwards, smoothly, between 0 and 100', () => {
    const s = somebody();
    s.put(8);
    let last = 0;
    const [ups, downs] = [[] as number[], [] as number[]];
    s.run(5, DT, () => {
      ups.push(s.senses.awareness - last);
      last = s.senses.awareness;
    });
    expect(last).toBe(100);
    expect(Math.min(...ups)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ups)).toBeLessThanOrEqual(NPC_SENSES.rise * NPC_SENSES.closeRise * DT + 1e-9);
    s.put(8, 180);
    s.run(20, DT, () => {
      downs.push(last - s.senses.awareness);
      last = s.senses.awareness;
    });
    expect(last).toBe(0);
    expect(Math.min(...downs.slice(20))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...downs)).toBeLessThanOrEqual(NPC_SENSES.fall * DT + 1e-9);
  });

  it.each([1 / 30, 1 / 60, 1 / 144])('does not depend on the length of a step, here %f', (dt) => {
    const s = somebody({ rise: 40, fall: 10, closeRange: 2, range: 10, farRise: 0.5 });
    s.put(6);
    s.run(1, dt);
    // Half way between close and far: three quarters of the pace, less than one interval late.
    expect(s.senses.awareness).toBeGreaterThan(30 * (1 - NPC_SENSES.interval) - 1.1);
    expect(s.senses.awareness).toBeLessThan(30 + 0.1);
  });

  it('rises faster the nearer the player is', () => {
    const after = [14, 8, 2].map((distance) => {
      const s = somebody();
      s.put(distance);
      s.run(0.6);
      return s.senses.awareness;
    });
    expect(after[1]).toBeGreaterThan(after[0] + 3);
    expect(after[2]).toBeGreaterThan(after[1] + 10);
  });

  it('has four levels', () => {
    const s = somebody();
    s.put(10);
    const seen: Record<string, number[]> = {};
    s.run(5, DT, () => (seen[s.senses.level] ??= []).push(s.senses.awareness));
    expect(Object.keys(seen)).toEqual(['UNAWARE', 'SUSPICIOUS', 'ALERT', 'FULLY_AWARE']);
    expect(Math.max(...seen.UNAWARE)).toBeLessThan(21);
    expect(Math.min(...seen.SUSPICIOUS)).toBeGreaterThanOrEqual(21);
    expect(Math.min(...seen.ALERT)).toBeGreaterThanOrEqual(51);
    expect(Math.min(...seen.FULLY_AWARE)).toBeGreaterThanOrEqual(81);
  });
});

describe('the events of the senses', () => {
  it('come once for each thing that happens, in a sensible order', () => {
    const s = somebody();
    s.put(8, 180);
    s.run(3);
    expect(s.events).toEqual([]);
    s.put(8);
    s.run(10);
    const levels = s.events.filter((e) => e.type === 'AWARENESS_LEVEL_CHANGED').map((e) => e.level);
    expect(levels).toEqual(['SUSPICIOUS', 'ALERT', 'FULLY_AWARE']);
    const increases = s.events.filter((e) => e.type === 'AWARENESS_INCREASED');
    expect(increases).toHaveLength(100 / NPC_SENSES.noteEvery);
    const others = s.types().filter((t) => !t.startsWith('AWARENESS'));
    expect(others).toEqual(['PLAYER_ENTERED_VISION', 'PLAYER_VISIBLE']);

    s.events.length = 0;
    s.run(10);
    expect(s.events).toEqual([]);
    s.put(2);
    s.run(5);
    expect(s.types()).toEqual(['PLAYER_CLOSE']);
    s.put(30);
    s.run(20);
    expect(s.types()).toEqual([
      ...['PLAYER_CLOSE', 'PLAYER_LOST', 'PLAYER_LEFT_VISION'],
      ...['AWARENESS_LEVEL_CHANGED', 'AWARENESS_LEVEL_CHANGED', 'AWARENESS_LEVEL_CHANGED'],
    ]);
  });

  it('tell being in view and being seen apart', () => {
    const s = somebody();
    const letGo = s.sight.block(wall(5));
    s.put(10);
    s.run(1);
    expect(s.types()).toEqual(['PLAYER_ENTERED_VISION']);
    letGo();
    s.run(0.2);
    expect(s.types().slice(0, 2)).toEqual(['PLAYER_ENTERED_VISION', 'PLAYER_VISIBLE']);
    s.sight.block(wall(5));
    s.run(0.2);
    expect(s.types()).toContain('PLAYER_LOST');
    expect(s.types()).not.toContain('PLAYER_LEFT_VISION');
  });

  it('do not flutter when the player stands at the edge of being close', () => {
    const s = somebody();
    s.put(2);
    s.run(3);
    s.events.length = 0;
    for (let i = 0; i < 20; i++) s.look(NPC_SENSES.closeRange + (i % 2 ? 0.1 : -0.1));
    expect(s.events).toEqual([]);
  });

  it('say who, where, how far, how aware and when, and keep it', () => {
    const s = somebody();
    s.run(2);
    s.player = { x: 3, y: 0.5, z: 4, yaw: 1 };
    s.run(0.2);
    const [first] = s.events;
    const { at, ...rest } = first;
    expect(rest).toEqual({
      ...{ type: 'PLAYER_ENTERED_VISION', id: 'npc-7', player: { x: 3, y: 0.5, z: 4 } },
      ...{ distance: 5, awareness: 0, level: 'UNAWARE' },
    });
    expect(at).toBeGreaterThan(2);
    expect(at).toBeLessThan(2.2);
    s.player = { x: 5, y: 0, z: 8, yaw: 1 };
    s.run(1);
    expect(first.player).toEqual({ x: 3, y: 0.5, z: 4 });
  });

  it('end at once with stop(), even when an event is the reason', () => {
    const s = somebody();
    s.tell = (e) => {
      s.events.push(e);
      s.senses.stop();
    };
    s.put(2);
    s.run(3);
    expect(s.types()).toEqual(['PLAYER_ENTERED_VISION']);
    expect(s.senses.awareness).toBe(0);
    const { rays } = s.sight;
    s.run(3);
    expect(s.sight.rays).toBe(rays);
  });
});

describe('the cost of the senses', () => {
  it('is no ray for a player who is far away, behind, or not there', () => {
    const s = somebody();
    s.run(2);
    for (const [distance, degrees] of [
      [40, 0],
      [16, 0],
      [8, 180],
      [8, 90],
    ])
      s.look(distance, degrees);
    expect(s.sight.rays).toBe(0);
  });

  it('is a ray only now and then', () => {
    const s = somebody({ interval: 0.15 });
    s.put(8);
    s.run(3);
    expect(s.sight.rays).toBeGreaterThanOrEqual(19);
    expect(s.sight.rays).toBeLessThanOrEqual(21);
  });

  it('is less for those far away, who still notice a sprinter in time', () => {
    const looks = (distance: number) => {
      const s = somebody();
      let asked = 0;
      s.put(distance);
      const { player } = s;
      Object.defineProperty(s, 'player', { get: () => (asked++, player) });
      s.run(6);
      return asked;
    };
    expect(looks(60)).toBeLessThan(looks(8) / 3);
    const s = somebody();
    let first = 0;
    let distance = 45;
    s.run(5, DT, () => {
      distance -= 10.6 * DT;
      if (distance > 3) s.put(distance);
      if (!first && s.senses.now.visible) first = distance;
    });
    expect(first).toBeGreaterThan(NPC_SENSES.range - 10.6 * 2 * NPC_SENSES.interval);
  });

  it('is spread: people who came together do not look together', () => {
    const steps = new Map<number, number>();
    for (let k = 0; k < 9; k++) {
      const s = somebody({ interval: 0.15 }, k / 9);
      s.put(8);
      let before = 0;
      let step = 0;
      s.run(0.9, DT, () => {
        const { rays } = s.sight;
        if (rays > before) steps.set(step, (steps.get(step) ?? 0) + rays - before);
        before = rays;
        step++;
      });
    }
    expect(Math.max(...steps.values())).toBeLessThanOrEqual(2);
  });
});

describe('the settings of the senses', () => {
  it('differ between the characters', () => {
    const all = NPC_IDS.map((id) => sensesConfig(SENSES_OF[id]));
    for (const { range, fov } of all) {
      expect(range).toBeGreaterThanOrEqual(12);
      expect(range).toBeLessThanOrEqual(18);
      expect(fov).toBeGreaterThanOrEqual(100);
      expect(fov).toBeLessThanOrEqual(120);
    }
    expect(new Set(all.map((c) => c.range)).size).toBeGreaterThan(3);
    expect(new Set(all.map((c) => c.rise)).size).toBeGreaterThan(3);
  });

  it('can be changed for one person', () => {
    const s = somebody();
    expect(s.look(8, 80).visible).toBe(false);
    s.senses.configure({ fov: 360 });
    expect(s.look(8, 80).visible).toBe(true);
    expect(s.look(8, 180).visible).toBe(true);
    s.senses.configure({ range: 5 });
    expect(s.look(8).visible).toBe(false);
    expect(() => s.senses.configure({ fov: -3 })).toThrow('fov');
    expect(somebody().senses.config.fov).toBe(NPC_SENSES.fov);
  });

  it.each<[Partial<SensesConfig>, string]>([
    [{ range: -1 }, 'range'],
    [{ rise: NaN }, 'rise'],
    [{ fov: 400 }, 'fov'],
    [{ range: 30, maxRange: 20 }, 'maxRange'],
    [{ interval: 0.5, farInterval: 0.1 }, 'farInterval'],
    [{ noteEvery: 0 }, 'noteEvery'],
    [{ levels: { SUSPICIOUS: 60, ALERT: 51, FULLY_AWARE: 81 } }, 'levels'],
  ])('refuse %o', (changes, words) => {
    expect(() => sensesConfig(changes)).toThrow(words);
  });
});
