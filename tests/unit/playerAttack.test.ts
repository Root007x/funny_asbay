import { beforeEach, describe, expect, it } from 'vitest';
import { tune } from '../../src/game/config/tuning';
import { PlayerAttack } from '../../src/game/player/PlayerAttack';

const DT = 1 / 60;

describe('the attacks', () => {
  let attack: PlayerAttack;
  /** Every phase, with the step in which it came. */
  let calls: [step: number, what: string][];
  let steps: number;
  const go = (seconds: number, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      each?.();
      steps++;
      attack.step(DT);
    }
  };
  const starts = () => calls.filter(([, what]) => what.startsWith('start'));

  beforeEach(() => {
    attack = new PlayerAttack();
    calls = [];
    steps = 0;
    attack.on((phase, kind) => calls.push([steps, `${phase} ${kind}`]));
  });

  it.each([
    ['LIGHT_ATTACK', 'light_attack_time'],
    ['HEAVY_ATTACK', 'heavy_attack_time'],
  ] as const)('%s starts, strikes and ends once per press', (kind, time) => {
    expect(attack.state).toBe('IDLE');
    expect(attack.progress).toBe(-1);
    attack.request(kind);
    go(DT);
    expect(attack.state).toBe(kind);
    go(3);
    expect(attack.state).toBe('IDLE');
    expect(calls.map(([, what]) => what)).toEqual([`start ${kind}`, `strike ${kind}`, `end ${kind}`]);
    expect(calls[2][0] * DT).toBeCloseTo(tune[time], 1);
  });

  it('is slower when heavy', () => {
    expect(tune.heavy_attack_time).toBeGreaterThan(tune.light_attack_time * 1.5);
    expect(tune.heavy_attack_cooldown).toBeGreaterThan(tune.light_attack_cooldown * 1.5);
  });

  it.each([
    ['LIGHT_ATTACK', 'light_attack_cooldown'],
    ['HEAVY_ATTACK', 'heavy_attack_cooldown'],
  ] as const)('%s cannot come faster than its cooldown, however wildly one clicks', (kind, cooldown) => {
    go(6, () => attack.request(kind));
    const at = starts().map(([step]) => step * DT);
    expect(at.length).toBeGreaterThan(2);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(tune[cooldown] - 1e-6);
    expect(at.length).toBeLessThanOrEqual(Math.ceil(6 / tune[cooldown]));
  });

  it('never makes two at a time, and forgets a press that came much too early', () => {
    attack.request('HEAVY_ATTACK');
    go(0.2);
    attack.request('LIGHT_ATTACK');
    go(0.2);
    expect(attack.state).toBe('HEAVY_ATTACK');
    go(2);
    expect(starts()).toHaveLength(1);
  });

  it('keeps a press that came only a little early', () => {
    attack.request('HEAVY_ATTACK');
    go(tune.heavy_attack_time - 0.1);
    attack.request('LIGHT_ATTACK');
    go(0.2);
    expect(attack.state).toBe('LIGHT_ATTACK');
    expect(calls.map(([, what]) => what)).toEqual([
      ...['start HEAVY_ATTACK', 'strike HEAVY_ATTACK', 'end HEAVY_ATTACK', 'start LIGHT_ATTACK'],
    ]);
  });

  it('lets a light attack in while the heavy one rests', () => {
    attack.request('HEAVY_ATTACK');
    go(tune.heavy_attack_time + 0.05);
    attack.request('HEAVY_ATTACK');
    go(DT);
    expect(attack.state).toBe('IDLE');
    attack.request('LIGHT_ATTACK');
    go(DT);
    expect(attack.state).toBe('LIGHT_ATTACK');
  });

  it('stops calling a listener that left, and starts afresh after a reset', () => {
    let count = 0;
    const stop = attack.on(() => count++);
    attack.request('HEAVY_ATTACK');
    go(DT);
    stop();
    go(0.1);
    expect(count).toBe(1);
    attack.reset();
    expect(attack.state).toBe('IDLE');
    attack.request('HEAVY_ATTACK');
    go(DT);
    expect(attack.state).toBe('HEAVY_ATTACK');
  });
});
