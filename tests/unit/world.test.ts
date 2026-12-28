import { describe, expect, it } from 'vitest';
import { NavGrid, resolveCollisions } from '../../src/game/world/NavGrid';

const bounds = { x0: -10, x1: 10, z0: -10, z1: 10 };
/** A wall from the top edge down to z = 5: the way round it is at the bottom. */
const wall = { x0: -1, x1: 1, z0: -10, z1: 5 };

describe('NavGrid', () => {
  const nav = new NavGrid(bounds, [wall]);

  it('knows walls and the outside', () => {
    expect(nav.blocked(0, 0)).toBe(true);
    expect(nav.blocked(5, 0)).toBe(false);
    expect(nav.blocked(50, 0)).toBe(true);
  });

  it('leads round a wall', () => {
    const flow = nav.flowTo(5, 0);
    const steps = flow[nav.cellOf(-5, 0)];
    // Straight through would be 20 cells.
    expect(steps).toBeGreaterThan(20);
    expect(flow[nav.cellOf(0, 0)]).toBe(-1);
  });

  it('moves a point out of a wall and leaves a free one alone', () => {
    const inside = { x: 0, z: 0 };
    const free = { x: 6.1, z: 3.2 };
    nav.settle([inside, free], { x: 5, z: 0 });
    expect(nav.blocked(inside.x, inside.z)).toBe(false);
    expect(free).toEqual({ x: 6.1, z: 3.2 });
  });
});

describe('resolveCollisions', () => {
  it('pushes out of a wall, out of something round, and back inside the street', () => {
    const atWall = { x: 1.2, z: 0 };
    resolveCollisions(atWall, 0.4, [wall], [], bounds);
    expect(atWall.x).toBeCloseTo(1.4);

    const atRound = { x: 5.5, z: 0 };
    resolveCollisions(atRound, 0.4, [], [{ x: 5, z: 0, r: 1 }], bounds);
    expect(atRound.x).toBeCloseTo(6.4);

    const outside = { x: 30, z: 0 };
    resolveCollisions(outside, 0.4, [], [], bounds);
    expect(outside.x).toBeLessThanOrEqual(10);
  });
});
