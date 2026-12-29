import * as THREE from 'three';
import type { Solid } from './types';
import { clearDistance, type ViewBlockers } from './viewBlockers';

/** A shape can hide somebody when its two longest sides are at least this long: a stall does, a pole does not. */
const LONG_SIDE = 0.8;
/** Just less than the coping of a wall. */
const SECOND_SIDE = 0.3;
/** Every look goes from a head to a chest, so what lies wholly below or above that is never in the way. */
const LOWEST_TOP = 1.1;
const HIGHEST_BOTTOM = 4.5;

/** Never drawn. Thin sheets count from both sides. */
const UNSEEN = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

/**
 * A shape of the street that people cannot see through, or null if it is too small or not at their height. It keeps
 * the shape itself, not a box round it. These are not the camera's ViewBoxes: that one may pass through much that is
 * solid. size: of the shape before it was turned.
 */
export function sightBlocker(shape: THREE.BufferGeometry, size: THREE.Vector3): THREE.Mesh | null {
  const [, second, longest] = [size.x, size.y, size.z].map(Math.abs).sort((a, b) => a - b);
  if (longest < LONG_SIDE || second < SECOND_SIDE) return null;
  if (!shape.boundingBox) shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  return max.y < LOWEST_TOP || min.y > HIGHEST_BOTTOM ? null : new THREE.Mesh(shape, UNSEEN);
}

/** The large things of a random event, which come and go: vans, cars, stages. As upright cylinders, as for the camera. */
export class EventBlockers extends THREE.Object3D {
  private readonly view: ViewBlockers = { boxes: [], solids: [] };

  constructor(private readonly solids: () => readonly Solid[]) {
    super();
    this.name = 'event things';
  }

  override raycast({ ray, far }: THREE.Raycaster, hits: THREE.Intersection[]): void {
    this.view.solids = this.solids();
    const { origin: o, direction: d } = ray;
    const distance = clearDistance(this.view, o.x, o.y, o.z, d.x, d.y, d.z, far, 0);
    if (distance < far) hits.push({ distance, point: ray.at(distance, new THREE.Vector3()), object: this });
  }
}
