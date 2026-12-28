/** Shapes as distance functions: below zero inside. They melt into each other, which boxes and balls cannot. */
export type Vec = readonly [x: number, y: number, z: number];
export type Sdf = (x: number, y: number, z: number) => number;

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smoothstep = (from: number, to: number, v: number) => {
  const k = clamp((v - from) / (to - from), 0, 1);
  return k * k * (3 - 2 * k);
};
/** from + the sum of the given directions, each times its length. */
export const along = (from: Vec, ...steps: [direction: Vec, length: number][]): Vec => {
  let [x, y, z] = from;
  for (const [d, l] of steps) {
    x += d[0] * l;
    y += d[1] * l;
    z += d[2] * l;
  }
  return [x, y, z];
};
export const mirrored = ([x, y, z]: Vec): Vec => [-x, y, z];

export function ellipsoid([cx, cy, cz]: Vec, [rx, ry, rz]: Vec): Sdf {
  const least = Math.min(rx, ry, rz);
  return (x, y, z) => {
    const px = (x - cx) / rx;
    const py = (y - cy) / ry;
    const pz = (z - cz) / rz;
    const k0 = Math.hypot(px, py, pz);
    const k1 = Math.hypot(px / rx, py / ry, pz / rz);
    return k1 < 1e-9 ? -least : (k0 * (k0 - 1)) / k1;
  };
}

export const sphere = (c: Vec, r: number): Sdf => ellipsoid(c, [r, r, r]);

/** A stick with round ends, thicker at one end. */
export function cone(a: Vec, b: Vec, ra: number, rb = ra): Sdf {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const len2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) / len2, 0, 1);
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h);
  };
}

/** Several sticks end to end, melted a little. */
export function chain(points: readonly Vec[], radii: readonly number[], melt = 0.01): Sdf {
  return union(melt, ...points.slice(1).map((p, i) => cone(points[i], p, radii[i], radii[i + 1])));
}

/** A box with round edges, turned so that its sides follow three given directions. */
export function block(c: Vec, half: Vec, round: number, axes: readonly [Vec, Vec, Vec]): Sdf {
  return (x, y, z) => {
    const p = [x - c[0], y - c[1], z - c[2]];
    let out = 0;
    let most = -Infinity;
    for (let i = 0; i < 3; i++) {
      const a = axes[i];
      const q = Math.abs(p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) - half[i] + round;
      out += Math.max(q, 0) ** 2;
      most = Math.max(most, q);
    }
    return Math.sqrt(out) + Math.min(most, 0) - round;
  };
}

/** Everything on the far side of a plane from its normal. */
export const below = (point: Vec, normal: Vec): Sdf => {
  const len = Math.hypot(...normal);
  const [nx, ny, nz] = [normal[0] / len, normal[1] / len, normal[2] / len];
  return (x, y, z) => (x - point[0]) * nx + (y - point[1]) * ny + (z - point[2]) * nz;
};

const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** k: how wide the seams melt. */
export const union =
  (k: number, ...shapes: Sdf[]): Sdf =>
  (x, y, z) => {
    let d = shapes[0](x, y, z);
    for (let i = 1; i < shapes.length; i++) d = smin(d, shapes[i](x, y, z), k);
    return d;
  };
export const both =
  (k: number, ...shapes: Sdf[]): Sdf =>
  (x, y, z) => {
    let d = shapes[0](x, y, z);
    for (let i = 1; i < shapes.length; i++) d = -smin(-d, -shapes[i](x, y, z), k);
    return d;
  };
export const cut =
  (k: number, from: Sdf, ...away: Sdf[]): Sdf =>
  (x, y, z) => {
    let d = from(x, y, z);
    for (const shape of away) d = -smin(-d, shape(x, y, z), k);
    return d;
  };
export const grow =
  (shape: Sdf, by: number): Sdf =>
  (x, y, z) =>
    shape(x, y, z) - by;
/** A skin of the given thickness, at a distance from the shape. */
export const shell =
  (shape: Sdf, at: number, thickness: number): Sdf =>
  (x, y, z) =>
    Math.abs(shape(x, y, z) - at) - thickness / 2;
/** The shape and its mirror image. Only the left half, x > 0, has to be modelled. */
export const pair =
  (shape: Sdf, k = 0): Sdf =>
  (x, y, z) =>
    smin(shape(x, y, z), shape(-x, y, z), k);
export const flip =
  (shape: Sdf): Sdf =>
  (x, y, z) =>
    shape(-x, y, z);
