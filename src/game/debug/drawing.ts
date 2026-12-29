import * as THREE from 'three';
import type { Point } from '../core/math';

/** Lines and marks for the debug views. They show through everything. */
export const line = (points: number, color: THREE.ColorRepresentation, pairs = false) => {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points * 3, 3));
  const paint = new THREE.LineBasicMaterial({ color, fog: false, depthTest: false });
  const drawn = pairs ? new THREE.LineSegments(shape, paint) : new THREE.Line(shape, paint);
  drawn.frustumCulled = false;
  drawn.renderOrder = 5;
  return drawn;
};

/** A ring on the ground. */
export const mark = (radius: number, color: THREE.ColorRepresentation) => {
  const ring = new THREE.RingGeometry(radius * 0.7, radius, 20).rotateX(-Math.PI / 2);
  const paint = new THREE.MeshBasicMaterial({ color, fog: false, depthTest: false, side: THREE.DoubleSide });
  const drawn = new THREE.Mesh(ring, paint);
  drawn.renderOrder = 5;
  return drawn;
};

/** Lays a line through points, all at the same height. */
export function drawLine({ geometry }: THREE.Line, y: number, points: readonly Readonly<Point>[]): void {
  const { position } = geometry.attributes;
  points.forEach(({ x, z }, i) => position.setXYZ(i, x, y, z));
  position.needsUpdate = true;
  geometry.setDrawRange(0, points.length);
}

/** Puts a mark somewhere, or hides it. */
export function put(o: THREE.Object3D, y: number, at: Readonly<Point> | null): void {
  o.visible = at !== null;
  if (at) o.position.set(at.x, y, at.z);
}
