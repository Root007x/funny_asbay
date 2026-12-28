import { describe, expect, it } from 'vitest';
import { AREAS, areaAt, hullOf, outsideOf } from '../../src/game/world/areas';
import {
  boxCollider,
  overlap,
  roundCollider,
  type Collider,
  type Overlap,
} from '../../src/game/world/collision/colliders';
import { CollisionWorld, STEP_UP } from '../../src/game/world/collision/CollisionWorld';
import { SpatialGrid } from '../../src/game/world/collision/SpatialGrid';

const R = 0.5;
/** The same chances every time. */
function chances(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const wall = (x: number, z: number, w: number, d: number, turn = 0, top?: number) =>
  boxCollider('wall', x, z, w, d, turn, top);

/** Walks for a while and returns the longest single step it really made. */
function walk(world: CollisionWorld, o: { x: number; z: number }, dx: number, dz: number, steps: number): number {
  let longest = 0;
  for (let i = 0; i < steps; i++) {
    const { x, z } = o;
    world.move(o, dx, dz, R);
    longest = Math.max(longest, Math.hypot(o.x - x, o.z - z));
  }
  return longest;
}

describe('the shapes', () => {
  const out: Overlap = { depth: 0, nx: 0, nz: 0 };

  it('a box gives the nearest way out, from a side, a corner and from inside', () => {
    const box = wall(0, 0, 4, 2);
    expect(overlap(box, 2.4, 0, R, out)).toBe(true);
    expect(out).toMatchObject({ nx: 1, nz: 0 });
    expect(out.depth).toBeCloseTo(0.1);
    expect(overlap(box, 2.3, 1.3, R, out)).toBe(true);
    expect(out.nx).toBeCloseTo(Math.SQRT1_2);
    expect(overlap(box, 0.2, 0.9, R, out)).toBe(true);
    expect(out).toMatchObject({ nz: 1 });
    expect(out.depth).toBeCloseTo(0.6);
    expect(overlap(box, 2.4, 1.4, R, out)).toBe(false);
  });

  it('a turned box is as wide as it looks, not as the box round it', () => {
    const box = wall(0, 0, 4, 0.4, Math.PI / 4);
    // Three.js turns +x toward -z.
    expect(overlap(box, 1.2, -1.2, R, out)).toBe(true);
    expect(overlap(box, 1.2, 1.2, R, out)).toBe(false);
    expect(box.x1).toBeCloseTo(2.2 * Math.SQRT1_2);
  });

  it('something round pushes straight away from its middle', () => {
    expect(overlap(roundCollider('pole', 0, 0, 1), 0, 1.2, R, out)).toBe(true);
    expect(out).toMatchObject({ nx: 0, nz: 1 });
    expect(out.depth).toBeCloseTo(0.3);
  });
});

describe('the grid of squares', () => {
  it('finds just what a look at everything finds, each once', () => {
    const chance = chances(3);
    const items: Collider[] = Array.from({ length: 200 }, () =>
      wall(chance() * 80 - 40, chance() * 60 - 30, 0.2 + chance() * 12, 0.2 + chance() * 6, chance() * 3),
    );
    const grid = new SpatialGrid(items);
    const found: Collider[] = [];
    for (let i = 0; i < 500; i++) {
      const [x, z, r] = [chance() * 110 - 55, chance() * 90 - 45, chance() * 6];
      grid.near(x, z, r, found);
      const all = items.filter((b) => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r);
      expect(new Set(found)).toEqual(new Set(all));
      expect(found.length).toBe(all.length);
    }
  });

  it('works when it is empty', () => {
    expect(new SpatialGrid([]).near(5, 5, 9, [])).toBe(0);
  });
});

describe('moving', () => {
  it('stops at a wall and slides along it without losing pace', () => {
    const world = new CollisionWorld([wall(5, 0, 2, 100)]);
    const straight = { x: 0, z: 0 };
    walk(world, straight, 0.1, 0, 100);
    expect(straight.x).toBeCloseTo(3.5, 2);
    expect(straight.z).toBe(0);
    const slanted = { x: 3.5, z: 0 };
    walk(world, slanted, 0.1, 0.1, 100);
    expect(slanted.x).toBeCloseTo(3.5, 2);
    expect(slanted.z).toBeCloseTo(10);
  });

  it('is not caught on the joints of a row of houses', () => {
    const row = Array.from({ length: 10 }, (_, i) => wall(i * 2, 2, 2, 2));
    const o = { x: 0, z: 0.4 };
    const longest = walk(new CollisionWorld(row), o, 0.14, 0.05, 100);
    expect(o.x).toBeCloseTo(14, 1);
    expect(longest).toBeLessThan(0.15);
  });

  it('rounds an outer corner and rests in an inner one', () => {
    const outer = { x: 0, z: 1.2 };
    walk(new CollisionWorld([wall(4, 0, 2, 2)]), outer, 0.1, 0, 80);
    expect(outer.x).toBeGreaterThan(5.5);

    const inner = { x: 0, z: 0 };
    const world = new CollisionWorld([wall(3, 0, 1, 10), wall(0, 3, 10, 1)]);
    walk(world, inner, 0.1, 0.1, 60);
    const { x, z } = inner;
    expect(world.depthAt(x, z, R)).toBe(0);
    // No trembling.
    expect(walk(world, inner, 0.1, 0.1, 60)).toBeLessThan(2e-3);
    // And it can leave.
    walk(world, inner, -0.1, 0, 10);
    expect(inner.x).toBeCloseTo(x - 1, 2);
  });

  it('does not go through something thin, however fast', () => {
    const world = new CollisionWorld([wall(5, 0, 0.1, 20)]);
    const o = { x: 0, z: 0 };
    world.move(o, 40, 0, R);
    expect(o.x).toBeCloseTo(4.45, 2);
  });

  it('comes to the same place at any number of steps a second', () => {
    const world = new CollisionWorld([wall(3, 0, 1, 6), roundCollider('tree', 2.5, 5, 0.7)]);
    const ends = [30, 60, 144].map((rate) => {
      const o = { x: 0, z: 0 };
      walk(world, o, 4 / rate, 3 / rate, rate * 2);
      return o;
    });
    for (const o of ends) {
      expect(o.x).toBeCloseTo(ends[1].x, 0);
      expect(o.z).toBeCloseTo(ends[1].z, 0);
    }
  });

  it('is let out bit by bit when something lands on it, and never thrown', () => {
    const world = new CollisionWorld([]);
    world.dynamic = [{ x: 0.1, z: 0, r: 1.5 }];
    const o = { x: 0, z: 0 };
    expect(walk(world, o, 0, 0, 20)).toBeLessThanOrEqual(0.2 + 1e-9);
    expect(world.depthAt(o.x, o.z, R)).toBe(0);
  });

  it('a car may push it along but not into a wall', () => {
    const house = wall(5, 0, 2, 20);
    const world = new CollisionWorld([house]);
    const car = { x: -3, z: 0.3, r: 1.2 };
    world.dynamic = [car];
    const o = { x: 0, z: 0 };
    const only = new CollisionWorld([house]);
    for (let i = 0; i < 200; i++) {
      car.x += 0.04;
      world.move(o, 0, 0, R);
      expect(only.depthAt(o.x, o.z, R)).toBeLessThan(0.05);
    }
  });

  it('never ends up inside anything, wherever it runs', () => {
    const chance = chances(8);
    const things = Array.from({ length: 60 }, (_, i) => {
      const [x, z] = [chance() * 30 - 15, chance() * 30 - 15];
      return i % 3
        ? wall(x, z, 0.3 + chance() * 3, 0.3 + chance() * 3, chance() * 3)
        : roundCollider('pole', x, z, 0.4);
    }).filter((c) => Math.hypot(c.x, c.z) > 4);
    const world = new CollisionWorld([...things, ...outsideOf([{ x0: -16, x1: 16, z0: -16, z1: 16 }])]);
    const o = { x: 0, z: 0 };
    let [dx, dz] = [0, 0];
    let deepest = 0;
    let longest = 0;
    for (let i = 0; i < 20_000; i++) {
      if (i % 20 === 0) {
        const a = chance() * 7;
        [dx, dz] = [Math.sin(a) * 0.22, Math.cos(a) * 0.22];
      }
      longest = Math.max(longest, walk(world, o, dx, dz, 1));
      deepest = Math.max(deepest, world.depthAt(o.x, o.z, R));
    }
    expect(deepest).toBeLessThan(0.002);
    expect(longest).toBeLessThan(0.35);
    expect(Math.max(Math.abs(o.x), Math.abs(o.z))).toBeLessThanOrEqual(15.6);
  });
});

describe('heights', () => {
  const world = new CollisionWorld(
    [wall(0, 0, 2, 2, 0, 0.6), wall(10, 0, 2, 2)],
    [{ x0: -20, x1: -5, z0: -5, z1: 5, y: 0.16 }],
  );

  it('knows the street, a step, and something to stand on for who can reach it', () => {
    expect(world.groundAt(5, 0)).toBe(0);
    expect(world.groundAt(-10, 0)).toBe(0.16);
    expect(world.groundAt(0, 0)).toBe(0);
    expect(world.groundAt(0, 0, 0.6)).toBe(0.6);
    expect(world.groundAt(10, 0, 99)).toBe(0);
  });

  it('a low thing stops who walks, not who jumps over it; a high one stops both', () => {
    expect(world.solidAt(0, 0, R)).toBe(true);
    expect(world.solidAt(0, 0, R, 0.5 + STEP_UP)).toBe(false);
    expect(world.solidAt(10, 0, R, 50)).toBe(true);
  });
});

describe('the areas', () => {
  it('are one connected world', () => {
    const reached = new Set([AREAS[0]]);
    // A Set grows while it is walked through.
    for (const a of reached)
      for (const b of AREAS) {
        const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
        const d = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
        if ((w >= 0 && d > 1) || (d >= 0 && w > 1)) reached.add(b);
      }
    expect(reached.size).toBe(AREAS.length);
  });

  it('what lies outside them is closed, and nothing inside them is', () => {
    const outside = new CollisionWorld(outsideOf(AREAS));
    const hull = hullOf(AREAS);
    for (let x = hull.x0 - 2; x <= hull.x1 + 2; x += 0.53)
      for (let z = hull.z0 - 2; z <= hull.z1 + 2; z += 0.53)
        expect(outside.solidAt(x, z, 0.001), `${x} ${z}`).toBe(areaAt(x, z) === null);
  });

  it('can be changed: two rooms and a door between them', () => {
    const rooms = [
      { x0: 0, x1: 10, z0: 0, z1: 10 },
      { x0: 10, x1: 12, z0: 4, z1: 6 },
      { x0: 12, x1: 20, z0: 0, z1: 10 },
    ];
    const world = new CollisionWorld(outsideOf(rooms));
    const throughDoor = { x: 5, z: 5 };
    walk(world, throughDoor, 0.1, 0, 120);
    expect(throughDoor.x).toBeCloseTo(17, 1);
    const besideIt = { x: 5, z: 1 };
    walk(world, besideIt, 0.1, 0, 120);
    expect(besideIt.x).toBeCloseTo(9.5, 2);
  });
});
