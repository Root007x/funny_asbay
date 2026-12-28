import { describe, expect, it } from 'vitest';
import { tune } from '../../src/game/config/tuning';
import { mulberry } from '../../src/game/core/random';
import { DialogueManager } from '../../src/game/events/engine/DialogueManager';
import { EventCooldownManager } from '../../src/game/events/engine/EventCooldownManager';
import { EventRewardManager } from '../../src/game/events/engine/EventRewardManager';
import { EventStateMachine } from '../../src/game/events/engine/EventStateMachine';

const COOLDOWN = { event_gap_min: 45, event_gap_max: 60, event_rest: 6, event_first_pool: 4 };
const REWARD = {
  event_points: 60,
  event_quick_points: 40,
  event_streak_points: 20,
  event_streak_max: 5,
  event_try_points: 10,
};
const IDS = Array.from({ length: 12 }, (_, i) => `e${i}`);

describe('EventCooldownManager', () => {
  it('keeps gaps between 45 and 60 seconds', () => {
    const cooldown = new EventCooldownManager(IDS, COOLDOWN, mulberry(1));
    for (let i = 0; i < 500; i++) {
      cooldown.rewind();
      expect(cooldown.wait).toBeGreaterThanOrEqual(45);
      expect(cooldown.wait).toBeLessThanOrEqual(60);
    }
  });

  it('shows twelve different events first, then rests six between repeats', () => {
    const cooldown = new EventCooldownManager(IDS, COOLDOWN, mulberry(5));
    const seen: string[] = [];
    for (let i = 0; i < 300; i++) {
      const id = cooldown.choose();
      cooldown.used(id);
      expect(seen.slice(-6)).not.toContain(id);
      seen.push(id);
    }
    expect(new Set(seen.slice(0, 12)).size).toBe(12);
  });

  it('adds one kind to the hat after every event', () => {
    const cooldown = new EventCooldownManager(IDS, COOLDOWN, mulberry(1));
    expect(cooldown.pool()).toHaveLength(4);
    cooldown.used('e0');
    expect(cooldown.pool()).toHaveLength(5);
    for (let i = 0; i < 20; i++) cooldown.used('e1');
    expect(cooldown.pool()).toHaveLength(12);
  });
});

describe('EventStateMachine', () => {
  it('refuses a wrong step', () => {
    const machine = new EventStateMachine();
    expect(() => machine.go('won')).toThrow();
    machine.go('announce');
    machine.go('active');
    expect(() => machine.go('announce')).toThrow();
    machine.go('won');
    expect(machine.over).toBe(true);
    machine.go('idle');
  });
});

describe('EventRewardManager', () => {
  it('pays a base, more for time left and for a streak, and a consolation', () => {
    const rewards = new EventRewardManager(REWARD);
    expect(rewards.award(true, 0.5)).toEqual({ total: 80, base: 60, quick: 20, streak: 0 });
    expect(rewards.award(true, 0).total).toBe(80);
    for (let i = 0; i < 9; i++) rewards.award(true, 0);
    expect(rewards.award(true, 0).streak).toBe(100);
    expect(rewards.award(false, 0).total).toBe(10);
    expect(rewards.award(true, 1).total).toBe(100);
  });

  it('works with the real tuning', () => {
    expect(new EventRewardManager(tune).award(true, 1).total).toBe(tune.event_points + tune.event_quick_points);
  });
});

describe('DialogueManager', () => {
  it('never says a line twice running, and falls back to the shared lines', () => {
    const talk = new DialogueManager({ any: { won: ['x'] }, a: { hit: ['1', '2', '3'] } }, mulberry(3));
    let last = '';
    for (let i = 0; i < 60; i++) {
      const line = talk.next('a', 'hit');
      expect(line).not.toBe(last);
      last = line;
    }
    expect(talk.next('a', 'won')).toBe('x');
    expect(talk.next('a', 'nothing')).toBe('');
  });
});
