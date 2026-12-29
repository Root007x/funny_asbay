import * as THREE from 'three';
import { LineOfSight } from '../../ai/LineOfSight';
import { coverConfig, type CoverConfig } from '../../config/hiding';
import type { Point } from '../../core/math';
import { TALL, type Collider } from '../collision/colliders';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { NavGrid } from '../NavGrid';
import type { Solid } from '../types';
import { SOLID_HEIGHT } from '../viewBlockers';
import type { CoverObject, CoverType, HidingPlace } from './CoverRegistry';

/** The room a body needs. */
const RADIUS = 0.5;
/** Shapes this near to an obstacle are a part of it. */
const BELONGS = 0.3;
/** What somebody on the other side would see first: from their eyes, so far beyond, to the face and to the knees. */
const EYES = 1.9;
const BEYOND = 4;
const FACE = 1.15;
const KNEES = 0.45;
/** Also not from this far aside, on one side at least: in radians. */
const ASLANT = 0.25;
/** Somebody must be able to come up to the other side: there is free ground within this of it. */
const ACROSS = 3;
/** The free square beside a place is this near. */
const DOOR = 0.75;

export interface CoverSource {
  collision: CollisionWorld;
  nav: NavGrid;
  /** The shapes that people cannot see through. */
  shapes: readonly THREE.Object3D[];
  /** What belongs to the chase. */
  keepClear?: readonly Readonly<Point>[];
  /** Places by hand, at least `gap` from their cover; see coverPoints.ts. They are checked like the others. */
  points?: readonly CoverPoint[];
}

/** A place by hand, behind the obstacle that it is nearest to. */
export interface CoverPoint extends Readonly<Point> {
  /** What it is for whoever reads it. */
  readonly what: string;
}

/** A place that has not been checked yet. nx, nz: away from the cover. */
interface Candidate extends Point {
  nx: number;
  nz: number;
  edge: number;
  side: 1 | -1;
}

const isType = (kind: string, { capacity }: CoverConfig): kind is CoverType => (capacity[kind as CoverType] ?? 0) > 0;

/**
 * Finds out what in the street one can hide behind, and where exactly. It goes by the obstacles, which know how large
 * things are and what they are, and by the shapes that block the view, which know what one can see through. A place
 * counts only if there is room for a body, a way to it, and nothing of a crouching body to be seen from beyond the
 * cover. Call it once: nothing it looks at ever moves.
 */
export function findCovers(source: CoverSource, changes: Partial<CoverConfig> = {}): CoverObject[] {
  const config = coverConfig(changes);
  const { collision, shapes, points = [] } = source;
  const boxes = shapes.map((shape) => ({ shape, box: new THREE.Box3().setFromObject(shape) }));
  const large = collision.statics.filter((c) => isLargeEnough(c, config));
  const byHand = new Map<Collider, CoverPoint[]>();
  for (const point of points) {
    const nearest = large.reduce<Collider | null>((a, b) => (!a || gapTo(b, point) < gapTo(a, point) ? b : a), null);
    // Nearer than the others and their head would be in it.
    if (nearest && gapTo(nearest, point) >= config.gap) byHand.set(nearest, [...(byHand.get(nearest) ?? []), point]);
  }

  const covers: CoverObject[] = [];
  const everywhere: HidingPlace[] = [];
  const counts = new Map<CoverType, number>();
  for (const collider of large) {
    const near = boxes.filter(({ box }) => {
      const { min, max } = box;
      const apart = min.x > collider.x1 + BELONGS || max.x < collider.x0 - BELONGS;
      return !apart && min.z <= collider.z1 + BELONGS && max.z >= collider.z0 - BELONGS && min.y < FACE;
    });
    const height = Math.max(0, ...near.map(({ box }) => box.max.y));
    if (height < config.minHeight) continue;
    const type = collider.kind as CoverType;
    const number = (counts.get(type) ?? 0) + 1;
    const own = near.map(({ shape }) => shape);
    const places: HidingPlace[] = [];
    const { x, z, hw, hd, ux, uz } = collider;
    const outline = { x, z, hw, hd, ux, uz };
    const capacity = config.capacity[type]!;
    const cover: CoverObject = { id: `${type}-${number}`, type, outline, height, shapes: own, places, capacity };
    const sight = new LineOfSight();
    sight.block(...own);
    const candidates = [...(byHand.get(collider) ?? []).map((at) => beside(collider, at)), ...around(collider, config)];
    for (const at of candidates) {
      if ([...everywhere, ...places].some((p) => Math.hypot(p.x - at.x, p.z - at.z) < config.apart)) continue;
      const door = roomAt(at, source, config);
      if (!door || !hasOtherSide(collider, at, source.nav, config) || !hides(collider, at, sight, config)) continue;
      const id = `${cover.id}/${places.length + 1}`;
      const y = collision.floorAt(at.x, at.z);
      const yaw = Math.atan2(-at.nx, -at.nz);
      places.push({ ...{ id, use: 'hide', x: at.x, z: at.z, y, yaw, door, cover }, edge: at.edge, side: at.side });
    }
    if (!places.length) continue;
    counts.set(type, number);
    covers.push(cover);
    everywhere.push(...places);
  }
  return covers;
}

const ROUND_PLACES = 8;

/** A cover out of something round that nobody can see through, or null if there is no room anywhere behind it. */
export function coverRound(
  id: string,
  { x, z, r }: Solid,
  source: CoverSource,
  changes: Partial<CoverConfig> = {},
): CoverObject | null {
  const config = coverConfig(changes);
  const { collision } = source;
  const places: HidingPlace[] = [];
  // The largest square inside: what is sure to hide somebody, whatever the side.
  const half = r * Math.SQRT1_2;
  const outline = { x, z, hw: half, hd: half, ux: 1, uz: 0 };
  const capacity = config.capacity.vehicle ?? 0;
  const cover: CoverObject = { id, type: 'vehicle', outline, height: SOLID_HEIGHT, shapes: [], places, capacity };
  for (let i = 0; i < ROUND_PLACES; i++) {
    const turn = (i / ROUND_PLACES) * Math.PI * 2;
    const [nx, nz] = [Math.sin(turn), Math.cos(turn)];
    const at = { x: x + nx * (r + config.gap), z: z + nz * (r + config.gap) };
    // Something else that the event brought stands there.
    if (collision.depthAt(at.x, at.z, RADIUS) > 0) continue;
    const door = roomAt(at, source, config);
    if (!door) continue;
    const y = collision.floorAt(at.x, at.z);
    const yaw = Math.atan2(-nx, -nz);
    places.push({ ...at, id: `${id}/${i + 1}`, use: 'hide', y, yaw, door, cover, edge: r, side: 1 });
  }
  return places.length && capacity ? cover : null;
}

function isLargeEnough(c: Collider, config: CoverConfig): boolean {
  return isType(c.kind, config) && !c.r && Math.max(c.hw, c.hd) * 2 >= config.minLength && c.top === TALL;
}

/** Points all round a box, `gap` away from it. */
function around({ x, z, hw, hd, ux, uz }: Collider, { gap, spacing, inset }: CoverConfig): Candidate[] {
  const found: Candidate[] = [];
  // Along the length on both sides, and along the depth at both ends.
  for (const [half, off, ax, az, nx, nz] of [
    [hw, hd, ux, uz, -uz, ux],
    [hw, hd, ux, uz, uz, -ux],
    [hd, hw, -uz, ux, ux, uz],
    [hd, hw, -uz, ux, -ux, -uz],
  ] as const) {
    const reach = half - inset;
    // Too narrow for a body.
    if (reach < -0.1) continue;
    const count = Math.max(1, Math.floor((2 * Math.max(0, reach)) / spacing) + 1);
    for (let i = 0; i < count; i++) {
      const along = count > 1 ? -reach + (2 * reach * i) / (count - 1) : 0;
      const [px, pz] = [x + ax * along + nx * (off + gap), z + az * along + nz * (off + gap)];
      found.push({ x: px, z: pz, nx, nz, ...endFrom(half, along, ax, az, nx, nz) });
    }
  }
  return found;
}

/** How far the nearer end is, and on which side of somebody who faces the cover. */
function endFrom(half: number, along: number, ax: number, az: number, nx: number, nz: number) {
  const toward = along < 0 ? -1 : 1;
  // Facing -n, the left is where a quarter turn to the left of that points.
  const left = ax * toward * -nz + az * toward * nx;
  return { edge: half - Math.abs(along), side: left >= 0 ? 1 : -1 } as const;
}

/** A point by hand, with the side of the box that it is on. */
function beside(c: Collider, at: Readonly<Point>): Candidate {
  const { x, z, hw, hd, ux, uz } = c;
  const [along, across] = [(at.x - x) * ux + (at.z - z) * uz, (at.z - z) * ux - (at.x - x) * uz];
  const long = Math.abs(across) - hd >= Math.abs(along) - hw;
  const sign = Math.sign(long ? across : along) || 1;
  const [nx, nz] = long ? [-uz * sign, ux * sign] : [ux * sign, uz * sign];
  const end = long ? endFrom(hw, along, ux, uz, nx, nz) : endFrom(hd, across, -uz, ux, nx, nz);
  return { x: at.x, z: at.z, nx, nz, ...end };
}

const gapTo = ({ x0, x1, z0, z1 }: Collider, { x, z }: Readonly<Point>) =>
  Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

/** The free square from which one gets there in a straight line, or null if there is no room or no way. */
function roomAt(
  at: Readonly<Point>,
  { collision, nav, keepClear = [] }: CoverSource,
  config: CoverConfig,
): Point | null {
  if (nav.cellOf(at.x, at.z) < 0 || collision.solidAt(at.x, at.z, RADIUS)) return null;
  if (keepClear.some(({ x, z }) => Math.hypot(x - at.x, z - at.z) < config.clear)) return null;
  let best: Point | null = null;
  let least = DOOR;
  for (const dx of [-0.5, 0, 0.5])
    for (const dz of [-0.5, 0, 0.5]) {
      const cell = nav.cellOf(at.x + dx, at.z + dz);
      if (nav.walledAt(cell)) continue;
      const door = nav.centreOf(cell);
      const away = Math.hypot(door.x - at.x, door.z - at.z);
      if (away < least && isOpen(collision, door, at)) [best, least] = [door, away];
    }
  return best;
}

function isOpen(collision: CollisionWorld, a: Readonly<Point>, b: Readonly<Point>): boolean {
  for (let k = 0; k <= 1; k += 0.25)
    if (collision.solidAt(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, RADIUS * 0.98)) return false;
  return true;
}

const thicknessAt = ({ hw, hd, ux, uz }: Collider, { nx, nz }: Candidate) =>
  Math.abs(nx * ux + nz * uz) > 0.5 ? hw * 2 : hd * 2;

/** Whether there is anybody to hide from: behind a house front or the wall at the end of the world there is not. */
function hasOtherSide(collider: Collider, at: Candidate, nav: NavGrid, { gap }: CoverConfig): boolean {
  const start = gap + thicknessAt(collider, at) + RADIUS;
  for (let far = start; far < start + ACROSS + RADIUS; far += 0.25)
    if (!nav.blocked(at.x - at.nx * far, at.z - at.nz * far)) return true;
  return false;
}

/** Whether the shapes of the cover hide a crouching body from somebody on the other side. */
function hides(collider: Collider, at: Candidate, sight: LineOfSight, { gap }: CoverConfig): boolean {
  const far = gap + thicknessAt(collider, at) + BEYOND;
  const blocked = (turn: number) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [dx, dz] = [-(at.nx * cos - at.nz * sin), -(at.nx * sin + at.nz * cos)];
    const eyes = { x: at.x + dx * far, y: EYES, z: at.z + dz * far };
    return [FACE, KNEES].every((y) => !sight.clear(eyes, { x: at.x, y, z: at.z }));
  };
  return blocked(0) && (blocked(ASLANT) || blocked(-ASLANT));
}
