import type { Box } from './types';

/** A part of the street where people who have nothing to do with the chase may appear. */
export interface SpawnZone extends Box {
  readonly name: string;
  /** The most people in it at once. */
  readonly most: number;
  /** How often it is chosen, compared with the others. */
  readonly weight: number;
  /** Which way people there mostly look, as Three.js turns things about y: 0 is south, +z. */
  readonly yaw: number;
}

const SOUTH = 0;
const EAST = Math.PI / 2;
const NORTH = Math.PI;
const WEST = -Math.PI / 2;

const zone = (
  name: string,
  [x0, x1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  yaw: number,
  most = 2,
  weight = 1,
): SpawnZone => ({ name, x0, x1, z0, z1, yaw, most, weight });

/**
 * Where people stand about. A zone may hold walls, stalls and poles: only its free squares are used, see SpawnPlaces.
 * Keep them inside AREAS and off the carriageway, where the events need room. `?spawns=1` draws them, with their free
 * squares; a browser test checks that each has enough.
 */
export const SPAWN_ZONES: readonly SpawnZone[] = [
  // The main street
  zone('North pavement, west', [-37, -14], [-5.9, -3.4], SOUTH),
  zone('Tea stall', [-12, 1], [-5.9, -3.4], NORTH, 3, 1.6),
  zone('North pavement, east', [2, 21], [-5.9, -3.4], SOUTH),
  zone('University gate', [22, 38], [-5.9, -3.4], SOUTH),
  zone('South pavement, west', [-38, -14], [7.3, 9.6], NORTH),
  zone('South pavement, middle', [-13, 9], [7.3, 9.6], NORTH),
  zone('Market front', [11, 37], [7.3, 9.6], NORTH, 2, 1.3),
  // Between the main street and the residential street
  zone('Bus stand', [-32, -14], [-17, -11.5], SOUTH, 3, 1.4),
  zone('West lane', [-13, -9.5], [-19.5, -7], SOUTH),
  zone('Middle lane', [-0.4, 4], [-19.5, -7], SOUTH),
  zone('East lane', [12, 16], [-19.5, -7], SOUTH),
  zone('Campus', [24, 37], [-19.5, -8.5], WEST),
  zone('Residential street, west', [-38, -12], [-29.9, -27], SOUTH),
  zone('Residential street, east', [2, 38], [-29.9, -27], SOUTH),
  // South of the main street
  zone('Rickshaw stand', [-14, -1], [10.5, 19], EAST),
  zone('Market', [10, 38], [13, 20], WEST, 3, 1.4),
  zone('Market, back', [10, 30], [25.5, 28.8], NORTH),
  zone('Commercial street, north side', [-38, 9], [19.7, 20.8], SOUTH),
  zone('Commercial street, south side', [-38, 9], [27.1, 28.9], NORTH, 3, 1.2),
];
