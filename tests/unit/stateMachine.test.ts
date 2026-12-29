import { describe, expect, it, vi } from 'vitest';
import { StateMachine, type State } from '../../src/game/ai/StateMachine';

type Id = 'a' | 'b' | 'c';
interface Context {
  calls: string[];
  /** What the current state wants to change to by itself. */
  wish: Id | null;
}
const state = (id: Id): State<Id, Context> => ({
  enter: ({ calls }) => void calls.push(`enter ${id}`),
  update: ({ calls, wish }, dt) => {
    calls.push(`update ${id} ${dt}`);
    return wish;
  },
  exit: ({ calls }) => void calls.push(`exit ${id}`),
});
const STATES = { a: state('a'), b: state('b'), c: state('c') };
const TABLE = { a: ['b'], b: ['a', 'c'], c: ['a'] } as const;

function make(cooldown = 0) {
  const context: Context = { calls: [], wish: null };
  const changed = vi.fn();
  const refused = vi.fn();
  const machine = new StateMachine<Id, Context>(STATES, TABLE, context, { cooldown, changed, refused });
  return { machine, context, changed, refused };
}

describe('StateMachine', () => {
  it('does nothing before it is started, and starts once', () => {
    const { machine, context, refused } = make();
    machine.update(1);
    expect(machine.request('b')).toBe(false);
    expect(refused).toHaveBeenCalledWith({ from: null, to: 'b', reason: 'stopped' });
    expect([machine.current, machine.previous, context.calls]).toEqual([null, null, []]);
    machine.start('a');
    machine.start('b');
    expect(machine.current).toBe('a');
    expect(context.calls).toEqual(['enter a']);
  });

  it('leaves the old state before it enters the new one, and remembers it', () => {
    const { machine, context, changed } = make();
    machine.start('a');
    machine.update(0.5);
    expect(machine.request('b')).toBe(true);
    expect(context.calls).toEqual(['enter a', 'update a 0.5', 'exit a', 'enter b']);
    expect([machine.current, machine.previous]).toEqual(['b', 'a']);
    expect(changed).toHaveBeenCalledWith({ from: 'a', to: 'b', after: 0.5, at: 0.5 });
  });

  it('refuses what the table does not allow, and stays as it was', () => {
    const { machine, context, changed, refused } = make();
    machine.start('a');
    machine.update(1);
    const before = [...context.calls];
    expect(machine.can('c')).toBe(false);
    expect(machine.request('c')).toBe(false);
    expect(machine.request('a')).toBe(false);
    expect(machine.request('nonsense' as Id)).toBe(false);
    expect(refused.mock.calls.map(([r]) => (r as { reason: string }).reason)).toEqual([
      'forbidden',
      'same',
      'forbidden',
    ]);
    expect([machine.current, machine.previous, machine.elapsed]).toEqual(['a', null, 1]);
    expect(context.calls).toEqual(before);
    expect(changed).not.toHaveBeenCalled();
  });

  it('counts the time in each state from its beginning, in any number of steps', () => {
    const { machine } = make();
    machine.start('a');
    for (let i = 0; i < 100; i++) machine.update(0.01);
    expect(machine.elapsed).toBeCloseTo(1);
    machine.request('b');
    expect(machine.elapsed).toBe(0);
    machine.update(0.25);
    expect(machine.elapsed).toBe(0.25);
  });

  it('follows a state that ends by itself', () => {
    const { machine, context } = make();
    machine.start('a');
    context.wish = 'b';
    machine.update(0.1);
    expect([machine.current, machine.previous]).toEqual(['b', 'a']);
  });

  it('does not change again within the cooldown; a state that ends by itself waits quietly', () => {
    const { machine, context, refused } = make(0.3);
    machine.start('a');
    expect(machine.can('b')).toBe(false);
    expect(machine.request('b')).toBe(false);
    expect(refused).toHaveBeenCalledWith({ from: 'a', to: 'b', reason: 'soon' });
    context.wish = 'b';
    machine.update(0.1);
    machine.update(0.1);
    expect(machine.current).toBe('a');
    expect(refused).toHaveBeenCalledOnce();
    machine.update(0.11);
    expect(machine.current).toBe('b');
  });

  it('complains once, not in every step, about a state that ends in a forbidden one', () => {
    const { machine, context, refused } = make();
    machine.start('a');
    context.wish = 'c';
    for (let i = 0; i < 50; i++) machine.update(0.1);
    expect(machine.current).toBe('a');
    expect(refused).toHaveBeenCalledOnce();
  });

  it('refuses a change that is asked for in the middle of another', () => {
    const { context, refused } = make();
    let inner: boolean | null = null;
    const machine: StateMachine<Id, Context> = new StateMachine<Id, Context>(
      { ...STATES, a: { ...STATES.a, exit: () => (inner = machine.request('b')) } },
      TABLE,
      context,
      { cooldown: 0, refused },
    );
    machine.start('a');
    expect(machine.request('b')).toBe(true);
    expect(inner).toBe(false);
    expect(refused).toHaveBeenCalledWith({ from: 'a', to: 'b', reason: 'busy' });
    expect(machine.current).toBe('b');
  });

  it('keeps the last changes only', () => {
    const { machine } = make();
    machine.start('a');
    for (let i = 0; i < 500; i++) machine.request(machine.current === 'a' ? 'b' : 'a');
    expect(machine.history.length).toBeLessThanOrEqual(12);
    expect(machine.history.at(-1)).toMatchObject({ from: 'b', to: 'a' });
  });

  it('leaves its state when it is stopped, once, and is deaf from then on', () => {
    const { machine, context } = make();
    machine.start('a');
    machine.stop();
    machine.stop();
    machine.update(1);
    machine.start('a');
    expect(context.calls).toEqual(['enter a', 'exit a']);
    expect(machine.current).toBeNull();
    expect(machine.request('b')).toBe(false);
  });
});
