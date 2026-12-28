import type { Sdf, Vec } from './sdf.ts';
import { simplify } from './simplify.ts';

/** Triangles with a colour each; points are shared where the surface is one. */
export interface Mesh {
  points: Vec[];
  normals: Vec[];
  triangles: [number, number, number][];
  colors: string[];
}

const EPS = 1e-3;

function gradient(f: Sdf, [x, y, z]: Vec): Vec {
  return [
    (f(x + EPS, y, z) - f(x - EPS, y, z)) / (2 * EPS),
    (f(x, y + EPS, z) - f(x, y - EPS, z)) / (2 * EPS),
    (f(x, y, z + EPS) - f(x, y, z - EPS)) / (2 * EPS),
  ];
}

const unit = ([x, y, z]: Vec): Vec => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/**
 * One closed surface round a shape ("surface nets"): a point in every cell the surface runs through, pulled onto the
 * surface itself, with the normal of the shape and not of the triangles. So few triangles already look round.
 * keep: the share of the triangles left after simplifying.
 */
export function mesh(f: Sdf, min: Vec, max: Vec, cell: number, color: string, keep: number): Mesh {
  const n = min.map((v, i) => Math.ceil((max[i] - v) / cell) + 2);
  const [nx, ny, nz] = n;
  const origin = min.map((v) => v - cell * 0.5);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const value = new Float64Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        value[at(i, j, k)] = f(origin[0] + i * cell, origin[1] + j * cell, origin[2] + k * cell);

  const points: Vec[] = [];
  const ids = new Int32Array(value.length).fill(-1);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const sum = [0, 0, 0];
        let crossings = 0;
        for (let axis = 0; axis < 3; axis++)
          for (let e = 0; e < 4; e++) {
            const from = [0, 0, 0];
            from[(axis + 1) % 3] = e & 1;
            from[(axis + 2) % 3] = e >> 1;
            const to = [...from];
            to[axis] = 1;
            const a = value[at(i + from[0], j + from[1], k + from[2])];
            const b = value[at(i + to[0], j + to[1], k + to[2])];
            if (a < 0 === b < 0) continue;
            crossings++;
            for (let c = 0; c < 3; c++) sum[c] += from[c] + (to[c] - from[c]) * (a / (a - b));
          }
        if (!crossings) continue;
        ids[at(i, j, k)] = points.length;
        const cellAt = [i, j, k];
        const p = sum.map((s, c) => origin[c] + (cellAt[c] + s / crossings) * cell);
        points.push([p[0], p[1], p[2]]);
      }

  const pull = (p: Vec): Vec => {
    for (let round = 0; round < 4; round++) {
      const g = gradient(f, p);
      const len2 = g[0] ** 2 + g[1] ** 2 + g[2] ** 2;
      if (len2 < 1e-6) break;
      const step = Math.max(-cell * 0.4, Math.min(cell * 0.4, f(...p) / len2));
      p = [p[0] - g[0] * step, p[1] - g[1] * step, p[2] - g[2] * step];
    }
    return p;
  };
  points.forEach((p, i) => (points[i] = pull(p)));

  const triangles: Mesh['triangles'] = [];
  const size = [nx, ny, nz];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++)
        for (let axis = 0; axis < 3; axis++) {
          const next = [i, j, k];
          next[axis]++;
          if (next[axis] >= size[axis]) continue;
          const inside = value[at(i, j, k)] < 0;
          if (inside === value[at(next[0], next[1], next[2])] < 0) continue;
          const u = (axis + 1) % 3;
          const v = (axis + 2) % 3;
          const corner = (du: number, dv: number) => {
            const c = [i, j, k];
            c[u] -= du;
            c[v] -= dv;
            return ids[at(c[0], c[1], c[2])];
          };
          const quad = [corner(1, 1), corner(0, 1), corner(0, 0), corner(1, 0)];
          if (!inside) quad.reverse();
          const [a, b, c, d] = quad;
          // The shorter diagonal keeps the surface smooth.
          const across = (p: number, q: number) => Math.hypot(...points[p].map((value, m) => value - points[q][m]));
          if (across(a, c) <= across(b, d)) triangles.push([a, b, c], [a, c, d]);
          else triangles.push([a, b, d], [b, c, d]);
        }
  const made: Mesh = {
    points,
    normals: points.map((p) => unit(gradient(f, p))),
    triangles,
    colors: triangles.map(() => color),
  };
  simplify(made, keep, (p) => {
    const on = pull(p);
    return [on, unit(gradient(f, on))];
  });
  return made;
}

/** Cuts the triangles along the line where level is 0, without moving anything. */
function split(m: Mesh, level: Sdf): void {
  const { points, normals } = m;
  const levels = points.map((p) => {
    const v = level(...p);
    // Nearly on the line is on it: no slivers.
    return Math.abs(v) < 2e-4 ? 0 : v;
  });
  const cuts = new Map<string, number>();
  const cutEdge = (a: number, b: number) => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    const known = cuts.get(key);
    if (known !== undefined) return known;
    const k = levels[a] / (levels[a] - levels[b]);
    const mix = (p: Vec, q: Vec): Vec => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
    points.push(mix(points[a], points[b]));
    normals.push(unit(mix(normals[a], normals[b])));
    levels.push(0);
    cuts.set(key, points.length - 1);
    return points.length - 1;
  };
  const triangles: Mesh['triangles'] = [];
  const colors: string[] = [];
  m.triangles.forEach((t, i) => {
    const signs = t.map((p) => Math.sign(levels[p]));
    const keep = (...made: Mesh['triangles']) => {
      triangles.push(...made);
      colors.push(...made.map(() => m.colors[i]));
    };
    if (!(signs.includes(1) && signs.includes(-1))) {
      keep(t);
      return;
    }
    const zero = signs.indexOf(0);
    if (zero >= 0) {
      const [a, b, c] = [t[zero], t[(zero + 1) % 3], t[(zero + 2) % 3]];
      const bc = cutEdge(b, c);
      keep([a, b, bc], [a, bc, c]);
      return;
    }
    // Turned so that the corner alone on its side comes first.
    const odd = signs.findIndex((s) => signs.filter((o) => o === s).length === 1);
    const [a, b, c] = [t[odd], t[(odd + 1) % 3], t[(odd + 2) % 3]];
    const ab = cutEdge(a, b);
    const ac = cutEdge(a, c);
    keep([a, ab, ac], [ab, b, c], [ab, c, ac]);
  });
  m.triangles = triangles;
  m.colors = colors;
}

export type Where = (x: number, y: number, z: number) => boolean;

/** Cuts a line into the mesh, for a border of `where` below. */
export function score(m: Mesh, at: Sdf, level: number): void {
  split(m, (x, y, z) => at(x, y, z) - level);
}

/**
 * Colours where `at` lies between two values, and only inside `where` if that is given. The borders are cut into the
 * mesh, so they are clean lines, as long as `at` is nearly even across a triangle: stripes should be planes.
 */
export function paint(m: Mesh, color: string, at: Sdf, from: number, to = Infinity, where?: Where): void {
  for (const edge of [from, to]) if (Number.isFinite(edge)) score(m, at, edge);
  m.triangles.forEach((t, i) => {
    const middle = t.reduce((sum, p) => sum + at(...m.points[p]), 0) / 3;
    if (!(middle > from && middle < to)) return;
    const [x, y, z] = [0, 1, 2].map((c) => (m.points[t[0]][c] + m.points[t[1]][c] + m.points[t[2]][c]) / 3);
    if (!where || where(x, y, z)) m.colors[i] = color;
  });
}
