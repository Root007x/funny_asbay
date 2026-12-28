import * as THREE from 'three';
import { ball, tube } from '../../characters/shapes';
import { box } from '../kit/shapes';
import type { Place, StreetBuilder } from '../StreetBuilder';
import type { Surface } from '../surfaces';

/** Pieces of ground are cut to this size, so that they belong to one square of the street each. */
const PIECE = 26;

/** A flat piece of ground from x0, z0 to x1, z1. */
function flat(
  { put, floor }: Place,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  color: string,
  of: Surface,
): void {
  // Feet stand on the pavements; what lies lower still is only drawn so, to keep the colours apart.
  if (y >= 0.03) floor((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y);
  for (let x = x0; x < x1; x += PIECE)
    for (let z = z0; z < z1; z += PIECE) {
      const [w, d] = [Math.min(PIECE, x1 - x), Math.min(PIECE, z1 - z)];
      put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), color, x + w / 2, y, z + d / 2, { of });
    }
}

/** Roads, pavements, yards and lanes, in calm colours so the people stand out. */
function surfaces(s: StreetBuilder): void {
  const tiles = '#cdbfa6';
  flat(s, -100, 100, -90, 90, -0.04, '#b89b73', 'earth');
  // The main street with its pavements.
  flat(s, -100, 100, -3, 7, 0, '#777a84', 'asphalt');
  flat(s, -100, 100, -6.2, -3, 0.03, tiles, 'tiles');
  flat(s, -100, 100, 7, 9.8, 0.03, tiles, 'tiles');
  // The bus yard, the lanes between the houses, the campus.
  flat(s, -41, -13, -20.4, -6.2, 0.012, '#a79f94', 'concrete');
  flat(s, -13, -0.8, -20.8, -6.2, 0.008, '#bfa078', 'earth');
  flat(s, -0.8, 3.9, -20.8, -6.2, 0.012, '#b98468', 'paving');
  flat(s, 10.9, 14.2, -20.8, -6.2, 0.012, '#b98468', 'paving');
  flat(s, 20.6, 22, -20.8, -6.2, 0.012, '#b98468', 'paving');
  flat(s, 22, 41, -20.2, -7.4, 0.012, '#83a95d', 'earth');
  flat(s, 28.5, 31.5, -20.8, -6.2, 0.024, '#c98f72', 'paving');
  // The residential street: bricks on edge, as in every older quarter.
  flat(s, -44, 44, -28.8, -20.8, 0.014, '#b5735b', 'paving');
  flat(s, -44, 44, -33, -28.8, 0.03, '#c6baa5', 'concrete');
  // The ways south, the commercial street and its forecourts.
  flat(s, -6, 9.6, 9.8, 19.8, 0.01, '#bd8f70', 'paving');
  flat(s, -44, 9, 19.6, 21, 0.03, tiles, 'tiles');
  flat(s, -44, 9, 21, 26.4, 0.006, '#7c7e88', 'asphalt');
  flat(s, -44, 9, 26.4, 29.4, 0.03, tiles, 'tiles');
  flat(s, -44, 9, 29.4, 36, 0.034, '#c2a99b', 'tiles');
  // The market.
  flat(s, 9.6, 44, 9.8, 31, 0.012, '#c3a586', 'concrete');
}

/** Kerbs, lines, crossings, covers and everything else that lies in the road. */
function markings({ put, rand }: StreetBuilder): void {
  const paint = '#efe6cd';
  const small = { small: true } as const;
  const lies = { rx: -Math.PI / 2, small: true } as const;
  for (let x = -70; x < 70; x += 1.6)
    for (const z of [-3.05, 7.05])
      put(box(1.52, 0.16, 0.2), Math.round(x / 1.6) % 2 ? '#e9dcb4' : '#4d505c', x, 0.03, z, { of: 'concrete' });
  for (let x = -41; x < 8; x += 1.6)
    for (const z of [20.95, 26.45]) put(box(1.56, 0.14, 0.18), '#b9ae9c', x, 0.03, z, { of: 'concrete', small: true });

  const crossings = [
    [-2.7, 0.7],
    [28.5, 31.5],
  ] as const;
  const free = (x: number) => crossings.every(([a, b]) => x < a - 1.4 || x > b + 1.4);
  for (let x = -68; x < 70; x += 5)
    if (free(x)) put(new THREE.PlaneGeometry(2.4, 0.2), paint, x, 0.012, 2, { rx: -Math.PI / 2, of: 'concrete' });
  for (const z of [-2.6, 6.6])
    for (let x = -65; x < 70; x += 10)
      put(new THREE.PlaneGeometry(9.4, 0.1), paint, x, 0.012, z, { rx: -Math.PI / 2, of: 'concrete' });
  for (let x = -40; x < 8; x += 4)
    put(new THREE.PlaneGeometry(1.8, 0.14), paint, x, 0.018, 23.7, { ...lies, of: 'concrete' });
  for (const [a, b] of crossings)
    for (let z = -2.3; z < 6.6; z += 1.05)
      put(new THREE.PlaneGeometry(b - a, 0.55), paint, (a + b) / 2, 0.014, z, { rx: -Math.PI / 2, of: 'concrete' });

  // Patches of new tar, oil, and the covers of the drains.
  for (const [x, z, w, d] of [
    [-31, 4.2, 3.4, 1.7],
    [-8.5, -1.2, 2.6, 2.1],
    [22, 0.6, 4.2, 1.4],
    [33, 5, 2, 2.2],
    [-26, 24.6, 3, 1.5],
    [-4, 22.4, 2.4, 1.6],
  ])
    put(new THREE.PlaneGeometry(w, d), '#5b5d66', x, 0.009, z, { ...lies, of: 'asphalt' });
  for (const [x, z] of [
    [-23, -13],
    [-30, -7.4],
    [-17.5, -11.4],
    [-24, 23],
  ])
    put(new THREE.CircleGeometry(0.7 + rand() * 0.5, 12), '#5a544f', x, 0.02, z, { ...lies, sz: 1, of: 'concrete' });
  for (const [x, z] of [
    [-17, 3.6],
    [10.5, 0.8],
    [31, -1.4],
    [-32, 22.6],
    [1, -24.8],
    [-21, -25.4],
  ]) {
    put(new THREE.CylinderGeometry(0.52, 0.55, 0.04, 18), '#4a4c55', x, 0.015, z, small);
    put(new THREE.RingGeometry(0.36, 0.42, 18), '#7f828d', x, 0.038, z, lies);
    for (const a of [-0.18, 0, 0.18]) put(box(0.5, 0.012, 0.05), '#7f828d', x, 0.038, z + a, small);
  }

  // The drain along the north pavement: slabs, with a gap here and there, and gratings at the kerb.
  for (let x = -41; x < 41; x += 1.3) {
    if (rand() < 0.08) put(box(1.2, 0.02, 0.62), '#33323a', x, 0.03, -5.75, small);
    else
      put(box(1.22, 0.07, 0.62), rand() < 0.5 ? '#b7ac9a' : '#a99f8e', x, 0.04, -5.75, { of: 'concrete', small: true });
  }
  for (let x = -33; x < 38; x += 11)
    for (const z of [-2.72, 6.72]) {
      put(box(1.0, 0.03, 0.36), '#2c2b33', x, 0.012, z, small);
      for (let i = 0; i < 6; i++) put(box(0.07, 0.03, 0.34), '#767985', x - 0.4 + i * 0.16, 0.022, z, small);
    }
  // An open gutter in front of the houses.
  for (let x = -40; x < 41; x += 4) {
    put(box(3.9, 0.02, 0.4), '#45484a', x, 0.036, -28.95, small);
    put(box(1.3, 0.08, 0.5), '#b7ac9a', x, 0.05, -28.95, { of: 'concrete', small: true });
  }
}

/** Water that never quite dries, with the sky in it, and what the street leaves lying about. */
function leftovers({ put, rand, scene }: StreetBuilder): void {
  const water = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    new THREE.MeshPhongMaterial({
      color: '#7f9fae',
      specular: '#ffe9c0',
      shininess: 90,
      transparent: true,
      opacity: 0.72,
    }),
    18,
  );
  let i = 0;
  for (const [x, z, r] of [
    [-12, 4.6, 1.1],
    [9, -0.6, 0.9],
    [-29, 0.4, 0.8],
    [26, 4.4, 1.2],
    [1.7, -28.1, 1.0],
    [-14, -23.2, 0.8],
    [-9.5, 24.9, 1.1],
    [-34, 25.2, 0.8],
    [25, 18.3, 0.9],
  ])
    // Two that overlap look less like a plate.
    for (const [dx, k] of [
      [0, 1],
      [0.7, 0.62],
    ])
      water.setMatrixAt(
        i++,
        new THREE.Matrix4()
          .makeScale(r * k, 1, r * k * 0.6)
          .setPosition(x + dx * r, 0.016 + k * 0.004, z + dx * r * 0.35),
      );
  scene.add(water);

  const small = { small: true } as const;
  for (let k = 0; k < 90; k++) {
    // Leaves and paper gather along the edges.
    const edge = [-5, -3.4, 7.4, 9.4, 20.4, 26.9, -28.2, -21.3][k % 8];
    const [x, z] = [rand() * 76 - 38, edge + (rand() - 0.5) * 0.7];
    const paper = k % 5 === 0;
    put(
      box(paper ? 0.2 : 0.14, 0.01, paper ? 0.15 : 0.07),
      paper ? '#f1ead8' : ['#a5883b', '#7f8f3c', '#b5672f'][k % 3],
      x,
      0.05,
      z,
      { ry: rand() * 6, ...small },
    );
  }
  for (let k = 0; k < 26; k++) {
    const [x, z] = [rand() * 76 - 38, 10.4 + rand() * 7];
    put(ball(0.05 + rand() * 0.06, 5, 4), '#a08f78', x, 0.03, z, small);
  }
  // A lost sandal, and nobody goes back for it.
  put(tube(0.12, 0.12, 0.05, 10), '#e2283c', -19, 0.03, 5.6, { sx: 0.7, sz: 1.6, ry: 0.7, ...small });
}

export function buildGround(s: StreetBuilder): void {
  surfaces(s);
  markings(s);
  leftovers(s);
}
