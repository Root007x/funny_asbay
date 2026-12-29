import type * as THREE from 'three';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import { AREAS, outsideOf } from './areas';
import { CollisionWorld } from './collision/CollisionWorld';
import { buildBusStand } from './districts/busStand';
import { buildCampus } from './districts/campus';
import { buildCommercial } from './districts/commercial';
import { buildCow } from './districts/cow';
import { buildGround } from './districts/ground';
import { buildLane } from './districts/lane';
import { buildMainStreet } from './districts/mainStreet';
import { buildMarket } from './districts/market';
import { buildRallies } from './districts/rallies';
import { buildResidential } from './districts/residential';
import { buildFlags, buildTown, buildTrees } from './districts/scenery';
import { buildSouthSide } from './districts/southSide';
import { buildTeaStall } from './districts/teaStall';
import { createSky } from './sky';
import { createStreetBuilder } from './StreetBuilder';
import type { HidingSpot } from './types';
import { withoutInnerBoxes, type ViewBox } from './viewBlockers';

export interface Street {
  /** What people bump into and stand on. */
  collision: CollisionWorld;
  /** What the camera must not look through. */
  viewBoxes: readonly ViewBox[];
  /** What people cannot see through. Never drawn. */
  sightBlockers: readonly THREE.Object3D[];
  spots: HidingSpot[];
  /** Where the tea drinker stands at the start. */
  tea: Point;
  cow: Point;
  repaint(): void;
  /** Moves what moves by itself, and leaves out what is too small and too far to be seen. */
  update(t: number, camera: THREE.Vector3, detail: number): void;
  dispose(): void;
}

/** Draws the neighbourhood into the scene, with the walls to bump into and the places to hide. */
export function buildStreet(scene: THREE.Scene, shadows: boolean, rand: Rng): Street {
  const s = createStreetBuilder(scene, shadows, rand);
  scene.add(createSky());
  buildGround(s);
  buildMainStreet(s);
  buildBusStand(s);
  const tea = buildTeaStall(s);
  buildLane(s);
  buildCampus(s);
  buildMarket(s);
  buildSouthSide(s);
  buildResidential(s);
  buildCommercial(s);
  buildTrees(s);
  buildTown(s);
  buildFlags(s);
  const cow = buildCow(s);
  buildRallies(s);
  s.finish();
  const viewBoxes = withoutInnerBoxes(s.viewBoxes);
  return {
    collision: new CollisionWorld([...s.colliders, ...outsideOf(AREAS)], s.floors),
    viewBoxes,
    sightBlockers: s.sightBlockers,
    spots: s.spots,
    tea,
    cow,
    repaint: () => s.repaint(),
    update(t, camera, detail) {
      cow.update(t);
      s.thinOut(camera, detail);
    },
    dispose: () => s.dispose(),
  };
}
