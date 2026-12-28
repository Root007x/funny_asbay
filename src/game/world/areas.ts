import { boxCollider, type Collider } from './collision/colliders';
import type { Box } from './types';

export type AreaKind = 'road' | 'pavement' | 'busStand' | 'seating' | 'market' | 'residential' | 'open';

/** A part of the town one can walk about in. What stands in it is not walkable; that is up to the colliders. */
export interface Area extends Box {
  name: string;
  kind: AreaKind;
}

/** The garden walls at both ends of the map, and the fronts of the houses in the north and south. */
const WEST = -38.9;
const EAST = 38.9;
const NORTH = -32.2;
const SOUTH = 36;

const area = (name: string, kind: AreaKind, x0: number, x1: number, z0: number, z1: number): Area => ({
  ...{ name, kind },
  ...{ x0, x1, z0, z1 },
});

/**
 * The playable world is all of these together, and nothing else. To make it larger or smaller, change or add a line:
 * the walls round it, the grid for finding ways and the debug view follow. Areas that touch are connected. Let every
 * edge lie where something visible stands, or people will run into thin air.
 */
export const AREAS: readonly Area[] = [
  area('Residential street', 'residential', WEST, EAST, NORTH, -20.8),
  area('Bus stand', 'busStand', WEST, -13, -20.8, -6.2),
  area('Tea stall', 'seating', -13, -0.8, -20.8, -6.2),
  area('Lanes', 'residential', -0.8, 22, -20.8, -6.2),
  area('University', 'open', 22, EAST, -20.8, -6.2),
  area('North pavement', 'pavement', WEST, EAST, -6.2, -3),
  area('Main street', 'road', WEST, EAST, -3, 7),
  area('South pavement', 'pavement', WEST, EAST, 7, 9.8),
  area('Rickshaw stand', 'open', WEST, 9.6, 9.8, 19.6),
  area('Commercial street', 'road', WEST, 9.6, 19.6, 29.4),
  area('Forecourts', 'pavement', WEST, 9.6, 29.4, SOUTH),
  area('Market', 'market', 9.6, EAST, 9.8, 30.4),
];

/** The area at x, z, or null outside the world. */
export function areaAt(x: number, z: number, areas: readonly Area[] = AREAS): Area | null {
  return areas.find((a) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1) ?? null;
}

/** The box round all areas, in whole units. */
export function hullOf(areas: readonly Box[]): Box {
  return {
    x0: Math.floor(Math.min(...areas.map((a) => a.x0))),
    x1: Math.ceil(Math.max(...areas.map((a) => a.x1))),
    z0: Math.floor(Math.min(...areas.map((a) => a.z0))),
    z1: Math.ceil(Math.max(...areas.map((a) => a.z1))),
  };
}

/** Thick enough that nothing gets through in one step. */
const EDGE = 4;

/** Obstacles that fill whatever belongs to no area, out to a little beyond the world. */
export function outsideOf(areas: readonly Box[]): Collider[] {
  const hull = hullOf(areas);
  const cuts = (edges: number[], from: number, to: number) =>
    [...new Set([from - EDGE, ...edges, to + EDGE])].sort((a, b) => a - b);
  const xs = cuts(areas.flatMap((a) => [a.x0, a.x1]), hull.x0, hull.x1); // prettier-ignore
  const zs = cuts(areas.flatMap((a) => [a.z0, a.z1]), hull.z0, hull.z1); // prettier-ignore
  const outside: Collider[] = [];
  for (let j = 1; j < zs.length; j++) {
    const z = (zs[j - 1] + zs[j]) / 2;
    let from: number | null = null;
    // One long box for all neighbours in a row.
    for (let i = 1; i <= xs.length; i++) {
      const x = (xs[i - 1] + xs[i]) / 2;
      const open = i === xs.length || areas.some((a) => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1);
      if (!open) from ??= xs[i - 1];
      else if (from !== null) {
        const to = xs[i - 1];
        outside.push(boxCollider('boundary', (from + to) / 2, z, to - from, zs[j] - zs[j - 1]));
        from = null;
      }
    }
  }
  return outside;
}
