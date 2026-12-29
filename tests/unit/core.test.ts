import { describe, expect, it, vi } from 'vitest';
import { TUNING, tune, type TuningKey } from '../../src/game/config/tuning';
import { readLaunchOptions } from '../../src/game/core/launchOptions';
import { clamp, turnToward } from '../../src/game/core/math';
import { SeededRandom } from '../../src/game/core/random';
import { createStore } from '../../src/store/createStore';

describe('SeededRandom', () => {
  it('replays the same chances from the same seed', () => {
    const random = new SeededRandom(7);
    const first = Array.from({ length: 5 }, random.next);
    random.reseed(7);
    expect(Array.from({ length: 5 }, random.next)).toEqual(first);
    expect(first.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe('math', () => {
  it('clamps', () => expect([clamp(-1, 0, 1), clamp(0.5, 0, 1), clamp(9, 0, 1)]).toEqual([0, 0.5, 1]));

  it('turns the short way round, at the same pace on any frame rate', () => {
    const once = { yaw: 3 };
    const twice = { yaw: 3 };
    turnToward(once, -3, 10, 0.1);
    turnToward(twice, -3, 10, 0.05);
    turnToward(twice, -3, 10, 0.05);
    expect(once.yaw).toBeGreaterThan(3);
    expect(twice.yaw).toBeCloseTo(once.yaw);
  });
});

describe('tuning', () => {
  it('starts every value inside its own range', () => {
    for (const [key, { value, min, max }] of Object.entries(TUNING)) {
      expect(value, key).toBeGreaterThanOrEqual(min);
      expect(value, key).toBeLessThanOrEqual(max);
      expect(tune[key as TuningKey]).toBe(value);
    }
  });
});

describe('readLaunchOptions', () => {
  it('asks for nothing special by default', () => {
    expect(readLaunchOptions('')).toEqual({
      ...{
        manual: false,
        debug: false,
        collision: false,
        npcs: false,
        spawns: false,
        ai: false,
        senses: false,
        moves: false,
        manners: false,
        hiding: false,
      },
      ...{ cheap: false, touch: false, seed: null, scene: null, event: null, population: null },
    });
  });
  it('reads the address', () => {
    expect(readLaunchOptions('?manual=1&seed=4&event=gate&touch=1')).toMatchObject({
      ...{ manual: true, seed: 4, event: 'gate', touch: true },
    });
  });
  it('reads how many people are wanted, and takes nonsense for nobody', () => {
    expect(readLaunchOptions('?population=12').population).toBe(12);
    expect(readLaunchOptions('?population=0').population).toBe(0);
    expect(readLaunchOptions('?population=-3').population).toBe(0);
    expect(readLaunchOptions('?population=many').population).toBe(0);
    // The test area has its own people.
    expect(readLaunchOptions('?npcs=1').population).toBe(0);
    expect(readLaunchOptions('?npcs=1&population=4').population).toBe(4);
    expect(readLaunchOptions('?spawns=1')).toMatchObject({ spawns: true, scene: 'play', population: null });
    expect(readLaunchOptions('?ai=1')).toMatchObject({ ai: true, scene: 'play', population: null });
    expect(readLaunchOptions('?senses=1')).toMatchObject({ senses: true, scene: 'play', population: null });
    expect(readLaunchOptions('?moves=1')).toMatchObject({ moves: true, scene: 'play', population: null });
    expect(readLaunchOptions('?manners=1')).toMatchObject({ manners: true, scene: 'play', population: null });
    expect(readLaunchOptions('?hiding=1')).toMatchObject({ hiding: true, scene: 'play', population: null });
  });
  it('goes to the street to show the street characters, unless told where', () => {
    expect(readLaunchOptions('?npcs=1')).toMatchObject({ npcs: true, scene: 'play' });
    expect(readLaunchOptions('?npcs=1&scene=figures')).toMatchObject({ npcs: true, scene: 'figures' });
  });
});

describe('createStore', () => {
  it('tells its readers only about real changes, and keeps what did not change', () => {
    const store = createStore<{ n: number; card: { title: string } | null }>({ n: 1, card: { title: 'a' } });
    const listener = vi.fn();
    store.subscribe(listener);
    const { card } = store.get();

    store.set({ n: 1, card: { title: 'a' } });
    expect(listener).not.toHaveBeenCalled();
    store.set({ n: 2, card: { title: 'a' } });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.get().card).toBe(card);
    store.set({ card: null });
    expect(store.get()).toEqual({ n: 2, card: null });
  });

  it('stops after unsubscribing', () => {
    const store = createStore({ n: 1 });
    const listener = vi.fn();
    store.subscribe(listener)();
    store.set({ n: 2 });
    expect(listener).not.toHaveBeenCalled();
  });
});
