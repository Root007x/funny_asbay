import type * as THREE from 'three';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import { buildBusStand } from './districts/busStand';
import { buildCampus } from './districts/campus';
import { buildCow } from './districts/cow';
import { buildGround } from './districts/ground';
import { buildLane } from './districts/lane';
import { buildMarket } from './districts/market';
import { buildFlags, buildTown, buildTrees } from './districts/scenery';
import { buildSouthSide } from './districts/southSide';
import { buildTeaStall } from './districts/teaStall';
import { createStreetBuilder } from './StreetBuilder';
import type { Box, HidingSpot } from './types';
import { withoutInnerBoxes, type ViewBox } from './viewBlockers';

export interface Street {
  boxes: readonly Box[];
  /** What the camera must not look through. */
  viewBoxes: readonly ViewBox[];
  spots: HidingSpot[];
  /** Where the tea drinker stands at the start. */
  tea: Point;
  cow: Point;
  repaint(): void;
  /** Moves what moves by itself. */
  update(t: number): void;
}

/** Draws the neighbourhood into the scene, with the walls to bump into and the places to hide. */
export function buildStreet(scene: THREE.Scene, shadows: boolean, rand: Rng): Street {
  const s = createStreetBuilder(scene, shadows, rand);
  buildGround(s);
  buildBusStand(s);
  const tea = buildTeaStall(s);
  buildLane(s);
  buildCampus(s);
  buildMarket(s);
  buildSouthSide(s);
  buildTrees(s);
  buildTown(s);
  buildFlags(s);
  const cow = buildCow(s);
  s.finish();
  const viewBoxes = withoutInnerBoxes(s.viewBoxes);
  return {
    boxes: s.boxes,
    viewBoxes,
    spots: s.spots,
    tea,
    cow,
    repaint: () => s.repaint(),
    update: (t) => cow.update(t),
  };
}
