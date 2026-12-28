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

  const names = () => calls.map(([, what]) => what.split(' ')[0]);

  it('makes one light attack per press', () => {
    expect(attack.state).toBe('IDLE');
    expect(attack.progress).toBe(-1);
    attack.request('LIGHT_ATTACK');
    go(DT);
    expect(attack.state).toBe('LIGHT_ATTACK');
    go(3);
    expect(attack.state).toBe('IDLE');
    expect(names()).toEqual(['start', 'strike', 'end']);
    expect(calls[2][0] * DT).toBeCloseTo(tune.light_attack_time, 1);
  });

  it('charges a heavy attack while the button is held, and strikes when it is let go', () => {
    attack.request('HEAVY_ATTACK');
    attack.hold(true);
    go(tune.heavy_charge_time / 2);
    expect(attack.state).toBe('HEAVY_CHARGE');
    expect(attack.progress).toBe(-1);
    expect(attack.power).toBeCloseTo(0.5, 1);
    go(4);
    expect(attack.state).toBe('HEAVY_CHARGE');
    expect(attack.power).toBe(1);
    expect(names()).toEqual(['charge', 'charged']);

    const letGo = steps;
    attack.hold(false);
    go(DT);
    expect(attack.state).toBe('HEAVY_ATTACK');
    go(3);
    expect(names()).toEqual(['charge', 'charged', 'start', 'strike', 'end']);
    expect(attack.power).toBe(1);
    expect((calls[4][0] - letGo) * DT).toBeCloseTo(tune.heavy_attack_time, 1);
  });

  it('makes a weak heavy attack of a quick click', () => {
    attack.request('HEAVY_ATTACK');
    go(3);
    expect(names()).toEqual(['charge', 'start', 'strike', 'end']);
    expect(attack.power).toBeGreaterThan(0);
    expect(attack.power).toBeLessThan(0.4);
  });

  it('charges as soon as it may when the button went down too early', () => {
    attack.request('LIGHT_ATTACK');
    go(DT);
    attack.request('HEAVY_ATTACK');
    attack.hold(true);
    go(tune.light_attack_time + 0.1);
    expect(attack.state).toBe('HEAVY_CHARGE');
  });

  it('can call off a charge, but not an attack', () => {
    attack.request('HEAVY_ATTACK');
    attack.hold(true);
    go(0.5);
    attack.cancel();
    expect(attack.state).toBe('IDLE');
    go(1);
    expect(names()).toEqual(['charge', 'end']);

    attack.request('HEAVY_ATTACK');
    go(0.4);
    expect(attack.state).toBe('HEAVY_ATTACK');
    attack.cancel();
    expect(attack.state).toBe('HEAVY_ATTACK');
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
    while (attack.state !== 'HEAVY_ATTACK') go(DT);
    go(tune.heavy_attack_time - 0.1);
    attack.request('LIGHT_ATTACK');
    go(0.2);
    expect(attack.state).toBe('LIGHT_ATTACK');
    expect(calls.map(([, what]) => what)).toEqual([
      ...['charge HEAVY_ATTACK', 'start HEAVY_ATTACK', 'strike HEAVY_ATTACK', 'end HEAVY_ATTACK'],
      'start LIGHT_ATTACK',
    ]);
  });

  it('lets a light attack in while the heavy one rests', () => {
    attack.request('HEAVY_ATTACK');
    while (attack.state !== 'HEAVY_ATTACK') go(DT);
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
    expect(attack.power).toBe(0);
    attack.request('HEAVY_ATTACK');
    go(DT);
    expect(attack.state).toBe('HEAVY_CHARGE');
  });
});
