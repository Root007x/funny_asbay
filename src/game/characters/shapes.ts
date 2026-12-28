import * as THREE from 'three';

/** A box with soft edges. */
export function rbox(w: number, h: number, d: number, radius = 0.08): THREE.BufferGeometry {
  const r = Math.min(radius, w / 2, h / 2, d / 2) * 0.999;
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0];
  const c = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    v[0] = p.getX(i);
    v[1] = p.getY(i);
    v[2] = p.getZ(i);
    let len = 0;
    for (let k = 0; k < 3; k++) {
      const side = Math.sign(v[k]) || 1;
      const onEdge = Math.abs(v[k]) > half[k] * 0.9;
      c[k] = side * (half[k] - r);
      v[k] = onEdge ? side * r : 0;
      len += v[k] * v[k];
    }
    len = Math.sqrt(len) || 1;
    for (let k = 0; k < 3; k++) v[k] /= len;
    p.setXYZ(i, c[0] + v[0] * r, c[1] + v[1] * r, c[2] + v[2] * r);
    n.setXYZ(i, v[0], v[1], v[2]);
  }
  return g;
}

export const ball = (r: number, across = 14, down = 10) => new THREE.SphereGeometry(r, across, down);
export const tube = (top: number, bottom: number, h: number, sides = 12) =>
  new THREE.CylinderGeometry(top, bottom, h, sides);
export const pill = (r: number, len: number, sides = 10) => new THREE.CapsuleGeometry(r, len, 4, sides);

/** Turn (r) and stretch (s) along each axis. */
export interface PartTransform {
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

/** Collects coloured shapes and merges them into one geometry, so a figure is few draw calls. */
export class Parts {
  private readonly list: { geometry: THREE.BufferGeometry; color: THREE.Color }[] = [];

  /** Adds a shape at x, y, z. The shape is used up: its geometry is changed and later freed. */
  add(shape: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, o: PartTransform = {}): this {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    geometry.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
        new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1),
      ),
    );
    this.list.push({ geometry, color: new THREE.Color(color) });
    return this;
  }

  /** The box round the shape added last. */
  get lastBounds(): THREE.Box3 {
    const { geometry } = this.list[this.list.length - 1];
    geometry.computeBoundingBox();
    return geometry.boundingBox!;
  }

  build(): THREE.BufferGeometry {
    const total = this.list.reduce((n, { geometry }) => n + geometry.attributes.position.count, 0);
    const position = new Float32Array(total * 3);
    const normal = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    let at = 0;
    for (const { geometry, color } of this.list) {
      const { count } = geometry.attributes.position;
      position.set(geometry.attributes.position.array, at * 3);
      normal.set(geometry.attributes.normal.array, at * 3);
      for (let i = 0; i < count; i++) color.toArray(colors, (at + i) * 3);
      at += count;
      geometry.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    merged.computeBoundingSphere();
    return merged;
  }
}
