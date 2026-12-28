import { describe, expect, it } from 'vitest';
import { boxCollider } from '../../src/game/world/collision/colliders';
import { CollisionWorld } from '../../src/game/world/collision/CollisionWorld';
import { NavGrid } from '../../src/game/world/NavGrid';

const bounds = { x0: -10, x1: 10, z0: -10, z1: 10 };
/** A wall from the top edge down to z = 5: the way round it is at the bottom. */
const world = new CollisionWorld([boxCollider('wall', 0, -2.5, 2, 15)]);
const newGrid = () => new NavGrid(bounds, (x, z) => world.solidAt(x, z, 0.5));

describe('NavGrid', () => {
  const nav = newGrid();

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

  it('closes what cannot be reached', () => {
    const halves = new CollisionWorld([boxCollider('wall', 0, 0, 2, 20)]);
    const grid = new NavGrid(bounds, (x, z) => halves.solidAt(x, z, 0.5));
    expect(grid.blocked(-5, 0)).toBe(false);
    grid.seal({ x: 5, z: 0 });
    expect(grid.blocked(-5, 0)).toBe(true);
    expect(grid.blocked(5, 0)).toBe(false);
  });
});
