import * as THREE from 'three';
import type { Place, PutOptions } from '../StreetBuilder';

type Put = Place['put'];
type Spot = readonly [x: number, y: number, z: number];

/** A box with sharp edges: 12 triangles, where rbox() has 44. For whatever is large, far or small. */
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/**
 * A box with soft edges for things that stand about: 24 points and 44 triangles, where the one people are made of has
 * 96 and 108. Each corner is cut off, and its three points look along their own sides, so light rolls over the edge.
 */
export function rbox(w: number, h: number, d: number, radius = 0.08): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2] as const;
  const r = Math.min(radius, ...half) * 0.999;
  const positions: number[] = [];
  const normals: number[] = [];
  // Corner c has the bits x, y, z for its sides; its point on side k is number c * 3 + k.
  const sign = (corner: number, axis: number) => (corner & (1 << axis) ? 1 : -1);
  for (let corner = 0; corner < 8; corner++)
    for (let side = 0; side < 3; side++)
      for (let axis = 0; axis < 3; axis++) {
        positions.push(sign(corner, axis) * (axis === side ? half[axis] : half[axis] - r));
        normals.push(axis === side ? sign(corner, axis) : 0);
      }
  const index: number[] = [];
  const at = (n: number, axis: number) => positions[n * 3 + axis];
  /** Adds a triangle, turned so that it is seen from outside. */
  const triangle = (a: number, b: number, c: number) => {
    const [u, v] = [b, c].map((n) => [0, 1, 2].map((k) => at(n, k) - at(a, k)));
    const out =
      (u[1] * v[2] - u[2] * v[1]) * (at(a, 0) + at(b, 0) + at(c, 0)) +
      (u[2] * v[0] - u[0] * v[2]) * (at(a, 1) + at(b, 1) + at(c, 1)) +
      (u[0] * v[1] - u[1] * v[0]) * (at(a, 2) + at(b, 2) + at(c, 2));
    index.push(a, ...(out > 0 ? [b, c] : [c, b]));
  };
  for (let corner = 0; corner < 8; corner++) triangle(corner * 3, corner * 3 + 1, corner * 3 + 2);
  for (let axis = 0; axis < 3; axis++) {
    const [j, k] = [(axis + 1) % 3, (axis + 2) % 3];
    const [stepJ, stepK, step] = [1 << j, 1 << k, 1 << axis];
    for (const at of [0, step]) {
      const [a, b, c, e] = [at, at + stepJ, at + stepJ + stepK, at + stepK].map((n) => n * 3 + axis);
      triangle(a, b, c);
      triangle(a, c, e);
    }
    // The four edges along this axis, each between two sides.
    for (const at of [0, stepJ, stepK, stepJ + stepK]) {
      const [a, b] = [at * 3 + j, at * 3 + k];
      const [c, e] = [(at + step) * 3 + k, (at + step) * 3 + j];
      triangle(a, b, c);
      triangle(a, c, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(index);
  return g;
}

/** A straight rod between two points. */
export function rod(
  put: Put,
  a: Spot,
  b: Spot,
  r: number,
  color: string,
  o: PutOptions & { sides?: number } = {},
): void {
  const from = new THREE.Vector3(...a);
  const along = new THREE.Vector3(...b).sub(from);
  const shape = new THREE.CylinderGeometry(r, r, along.length(), o.sides ?? 6);
  shape.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()),
  );
  const middle = from.addScaledVector(along, 0.5);
  put(shape, color, middle.x, middle.y, middle.z, o);
}

/** An outline seen from the side, given a thickness: x ahead, y up, `width` across z, centred, with soft edges. */
export function profile(
  points: readonly (readonly [x: number, y: number])[],
  width: number,
  soft = 0.05,
): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const depth = Math.max(0.01, width - soft * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: soft > 0,
    bevelSize: soft,
    bevelOffset: -soft,
    bevelThickness: soft,
    bevelSegments: 2,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** A band bent along part of a circle, seen from the side: hoods, mudguards, arches. Angles in radians from +x. */
export function bow(
  r: number,
  thick: number,
  width: number,
  from: number,
  to: number,
  steps = 10,
): THREE.BufferGeometry {
  const at = (radius: number, i: number): [number, number] => {
    const a = from + ((to - from) * i) / steps;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  };
  const outer = Array.from({ length: steps + 1 }, (_, i) => at(r, i));
  const inner = Array.from({ length: steps + 1 }, (_, i) => at(r - thick, steps - i));
  return profile([...outer, ...inner], width, 0);
}

/** A hanging cable as a thin three-sided tube. */
export function cable(put: Put, a: Spot, b: Spot, sag: number, r: number, color: string, o: PutOptions = {}): void {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(...a),
    new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2),
    new THREE.Vector3(...b),
  );
  put(new THREE.TubeGeometry(curve, 10, r, 3), color, 0, 0, 0, { view: false, ...o });
}
