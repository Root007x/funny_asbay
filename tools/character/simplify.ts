import type { Vec } from './sdf.ts';
import type { Mesh } from './mesher.ts';

type Quadric = Float64Array;

/** Adds the squared distance to a plane. */
function addPlane(q: Quadric, [a, b, c]: Vec, d: number, w: number): void {
  const v = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
  for (let i = 0; i < 10; i++) q[i] += v[i] * w;
}
const errorAt = (q: Quadric, [x, y, z]: Vec) =>
  q[0] * x * x +
  2 * q[1] * x * y +
  2 * q[2] * x * z +
  2 * q[3] * x +
  q[4] * y * y +
  2 * q[5] * y * z +
  2 * q[6] * y +
  q[7] * z * z +
  2 * q[8] * z +
  q[9];

const cross = (a: Vec, b: Vec, c: Vec): Vec => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};

/**
 * Takes points away where they are missed least (Garland and Heckbert's quadric errors), until `keep` of the
 * triangles are left. settle: puts a moved point back onto the surface and gives its normal.
 */
export function simplify(m: Mesh, keep: number, settle: (p: Vec) => [point: Vec, normal: Vec]): void {
  const { points, normals } = m;
  const triangles = m.triangles.map((t) => [...t]);
  const around = points.map(() => new Set<number>());
  const quadrics = points.map(() => new Float64Array(10));
  const area = (t: number[]) => cross(points[t[0]], points[t[1]], points[t[2]]);
  triangles.forEach((t, i) => {
    const n = area(t);
    const size = Math.hypot(...n) || 1e-12;
    const u: Vec = [n[0] / size, n[1] / size, n[2] / size];
    const p = points[t[0]];
    for (const v of t) {
      around[v].add(i);
      addPlane(quadrics[v], u, -(u[0] * p[0] + u[1] * p[1] + u[2] * p[2]), size);
    }
  });
  const version = new Int32Array(points.length);
  interface Edge {
    cost: number;
    a: number;
    b: number;
    va: number;
    vb: number;
  }
  // A binary heap, cheapest first.
  const heap: Edge[] = [];
  const push = (e: Edge) => {
    let i = heap.push(e) - 1;
    while (i && heap[(i - 1) >> 1].cost > e.cost) {
      heap[i] = heap[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    heap[i] = e;
  };
  const pop = (): Edge | undefined => {
    const top = heap[0];
    const last = heap.pop();
    if (!last || !heap.length) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= heap.length) break;
      if (c + 1 < heap.length && heap[c + 1].cost < heap[c].cost) c++;
      if (heap[c].cost >= last.cost) break;
      heap[i] = heap[c];
      i = c;
    }
    heap[i] = last;
    return top;
  };
  const middle = (a: number, b: number): Vec => [
    (points[a][0] + points[b][0]) / 2,
    (points[a][1] + points[b][1]) / 2,
    (points[a][2] + points[b][2]) / 2,
  ];
  const consider = (a: number, b: number) => {
    const q = quadrics[a].map((v, i) => v + quadrics[b][i]);
    const p = middle(a, b);
    const length = Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1], points[a][2] - points[b][2]);
    // The small share of the length keeps the triangles even where the surface is flat.
    push({ cost: errorAt(q, p) + length ** 4 * 0.02, a, b, va: version[a], vb: version[b] });
  };
  const neighbours = (v: number) => {
    const out = new Set<number>();
    for (const t of around[v]) for (const p of triangles[t]) if (p !== v) out.add(p);
    return out;
  };
  points.forEach((_, a) => {
    for (const b of neighbours(a)) if (a < b) consider(a, b);
  });

  let left = triangles.length;
  const target = left * keep;
  while (left > target) {
    const e = pop();
    if (!e) break;
    const { a, b } = e;
    if (e.va !== version[a] || e.vb !== version[b]) continue;
    const near = neighbours(b);
    let shared = 0;
    for (const p of neighbours(a)) if (near.has(p)) shared++;
    // Anything else would pinch the surface.
    if (shared !== 2) continue;
    const [to, normal] = settle(middle(a, b));
    const turnsOver = [a, b].some((v) =>
      [...around[v]].some((t) => {
        const tri = triangles[t];
        if (tri.includes(a) && tri.includes(b)) return false;
        const before = area(tri);
        const [p, q, r] = tri.map((i) => (i === v ? to : points[i]));
        const after = cross(p, q, r);
        const dot = before[0] * after[0] + before[1] * after[1] + before[2] * after[2];
        return dot < 0.35 * Math.hypot(...before) * Math.hypot(...after);
      }),
    );
    if (turnsOver) continue;
    points[a] = to;
    normals[a] = normal;
    quadrics[a] = quadrics[a].map((v, i) => v + quadrics[b][i]);
    for (const t of [...around[b]]) {
      const tri = triangles[t];
      if (tri.includes(a)) {
        for (const p of tri) around[p].delete(t);
        tri.length = 0;
        left--;
      } else {
        tri[tri.indexOf(b)] = a;
        around[a].add(t);
      }
    }
    around[b].clear();
    version[a]++;
    version[b]++;
    for (const p of neighbours(a)) consider(a, p);
  }

  // Close the gaps in the numbering.
  const ids = new Map<number, number>();
  const kept: Vec[] = [];
  const keptNormals: Vec[] = [];
  const id = (p: number) => {
    let i = ids.get(p);
    if (i === undefined) {
      i = kept.push(points[p]) - 1;
      keptNormals.push(normals[p]);
      ids.set(p, i);
    }
    return i;
  };
  m.triangles = triangles.filter((t) => t.length).map(([a, b, c]) => [id(a), id(b), id(c)]);
  m.points = kept;
  m.normals = keptNormals;
  m.colors = m.triangles.map(() => m.colors[0]);
}
