import * as THREE from 'three';
import { rbox, tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** Trees, with instanced crowns. */
export function buildTrees(s: StreetBuilder): void {
  const { put, block, blockView, hide, scene, shadows, rand } = s;
  const trees = [
    [-36.5, 9.8],
    [-21, 14.5],
    [-13, 14.6],
    [-37, -20.5],
    [8, 15.4],
    [34.5, 15],
    [24, -11.5],
    [36, -18.5],
    [31.8, -18.6],
    [-11.5, -11.5],
    [36.6, 9.8],
    [-28, -20.6],
  ];
  const crown = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshLambertMaterial({ flatShading: true }),
    trees.length * 4,
  );
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    c3 = new THREE.Color();
  let ci = 0;
  for (const [x, z] of trees) {
    put(tube(0.2, 0.3, 2.2, 8), '#7d4a1e', x, 1.1, z);
    put(tube(0.62, 0.7, 0.4, 10), '#e9dcc0', x, 0.2, z);
    block(x, z, 1, 1);
    // The crown, which is instanced.
    blockView({ x0: x - 1.5, x1: x + 1.5, y0: 2.1, y1: 4.6, z0: z - 1.5, z1: z + 1.5 });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + x,
        r = i ? 0.75 : 0,
        s = (i ? 0.85 : 1.2) + rand() * 0.2;
      crown.setMatrixAt(
        ci,
        M.compose(
          new THREE.Vector3(x + Math.cos(a) * r, 2.9 + (i ? 0 : 0.6), z + Math.sin(a) * r),
          q,
          new THREE.Vector3(s, s * 0.85, s),
        ),
      );
      crown.setColorAt(ci++, c3.set(['#4f9d45', '#66b34e', '#3f8a4a', '#7cc158'][i]));
    }
  }
  crown.castShadow = shadows;
  crown.frustumCulled = false;
  scene.add(crown);
  hide(-21.2, 15.9, 1.0, -0.2);
  hide(-28, -21.9, 0.9, 0.3);
}

/** A low wall and the far town. */
export function buildTown(s: StreetBuilder): void {
  const { put, rand } = s;
  for (let x = -40; x < 42; x += 4) {
    put(rbox(4, 0.8, 0.35, 0.05), '#d98f5c', x, 0.4, 18.1);
    put(rbox(4.05, 0.14, 0.45, 0.04), '#f7e6c4', x, 0.84, 18.1);
  }
  const cols = ['#e8b17a', '#d98d7c', '#9cc3b9', '#c7a4cf', '#e9cf8c', '#8fb0d0'];
  const tower = (x: number, z: number, w: number, h: number, d: number, i: number) => {
    put(new THREE.BoxGeometry(w, h, d), cols[i % 6], x, h / 2, z);
    put(new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3), '#f3e4c8', x, h, z);
    for (let y = 1.4; y < h - 1; y += 2.1)
      for (let a = -w / 2 + 0.9; a < w / 2 - 0.4; a += 1.6) {
        put(
          new THREE.BoxGeometry(0.8, 1.0, 0.08),
          rand() < 0.2 ? '#ffe49a' : '#4b6680',
          x + a,
          y + 0.4,
          z + d / 2 + 0.03,
        );
        if (rand() < 0.3)
          put(
            new THREE.BoxGeometry(1.1, 0.35, 0.5),
            ['#e2283c', '#0b7f86', '#ffd23c'][Math.floor(rand() * 3)],
            x + a,
            y - 0.2,
            z + d / 2 + 0.25,
          );
      }
  };
  let i = 0;
  for (let x = -60; x < 62; x += 6.4) {
    tower(x, -30, 5.8, 4.5 + rand() * 7, 6, i++);
  }
  for (const s of [-1, 1]) for (const z of [-20, -11, 12, 21]) tower(s * 45, z, 9, 3 + rand() * 4, 7.6, i++);
  for (let z = -22; z < 17; z += 3)
    if (z < -4 || z > 7) for (const s of [-1, 1]) put(rbox(0.35, 1.2, 3, 0.05), '#d98f5c', s * 39, 0.6, z);
  for (const s of [-1, 1]) {
    put(rbox(0.5, 0.9, 9.4, 0.1), '#ffd23c', s * 39.2, 0.5, 2);
    for (let k = -4; k < 5; k++) put(rbox(0.54, 0.92, 0.5, 0.05), '#2a1626', s * 39.2, 0.5, 2 + k, { rx: 0.3 });
  }
}

/** Paper flags across the road, instanced. */
export function buildFlags(s: StreetBuilder): void {
  const { put, scene } = s;
  const lines = [
      [-37, -6.2, -23, -6.2],
      [-12.4, 9.4, 0.6, -5.8],
      [8.4, -7.6, 21, -7.6],
      [21, 9.6, 36, -5.6],
      [-36, 10.4, -24, 9.4],
    ],
    per = 20;
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    c3 = new THREE.Color(),
    tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3));
  tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8], 3));
  const flags = new THREE.InstancedMesh(
    tri,
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    lines.length * per,
  );
  let fi = 0;
  for (const [x0, z0, x1, z1] of lines) {
    for (const [x, z] of [
      [x0, z0],
      [x1, z1],
    ])
      put(tube(0.08, 0.1, 4.4, 7), '#8b8fa0', x, 2.2, z);
    const a = Math.atan2(x1 - x0, z1 - z0);
    q.setFromEuler(new THREE.Euler(0, a - Math.PI / 2, 0));
    for (let k = 0; k < per; k++) {
      const t = (k + 0.5) / per;
      flags.setMatrixAt(
        fi,
        M.compose(
          new THREE.Vector3(x0 + (x1 - x0) * t, 4.3 - Math.sin(t * Math.PI) * 0.9, z0 + (z1 - z0) * t),
          q,
          new THREE.Vector3(1, 1, 1),
        ),
      );
      flags.setColorAt(fi++, c3.set(['#ff5a8a', '#ffd23c', '#35c4c9', '#ff8a1f', '#a4d65e'][k % 5]));
    }
  }
  flags.frustumCulled = false;
  scene.add(flags);
}
