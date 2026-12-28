import * as THREE from 'three';
import { ball, tube } from '../../characters/shapes';
import { building, type BuildingPlan } from '../kit/building';
import { boundaryWall, posters, tree, type TreeKind } from '../kit/furniture';
import { box, cable } from '../kit/shapes';
import type { StreetBuilder } from '../StreetBuilder';
import { LAMP_LINE, LAMPS, POLE_LINE, POLES } from './mainStreet';

/** Trees where there is room for them. */
export function buildTrees(s: StreetBuilder): void {
  const trees: [number, number, TreeKind, number][] = [
    [-36.5, 9.8, 'shade', 1],
    [-21, 14.5, 'flame', 1],
    [-13, 14.6, 'shade', 0.95],
    [-37, -20.5, 'banana', 1],
    [8, 15.4, 'shade', 1.05],
    [34.5, 15, 'palm', 1],
    [23.9, -18, 'shade', 0.9],
    [36, -18.2, 'flame', 0.95],
    [31.9, -18, 'palm', 1],
    [-11.5, -11.5, 'shade', 1],
    [36.6, 9.8, 'flame', 0.95],
    [-28, -20.6, 'palm', 1.05],
  ];
  for (const [x, z, kind, size] of trees) tree(s.at(x, 0, z), kind, size);
  s.hide(-21.2, 15.9, 1.0, -0.2);
  s.hide(-28, -21.9, 0.9, 0.3);
}

/** The houses at both ends of the map, whose fronts look along the street. */
const ENDS: readonly (readonly [z: number, west: BuildingPlan, east: BuildingPlan])[] = [
  [
    -25.6,
    { w: 9.6, d: 8, floors: 3, wall: '#c9a7a0', trim: '#efe6d8', bays: ['wbw'], railing: '#5d6b74', roof: ['tank'] },
    { w: 9.6, d: 8, floors: 4, wall: '#9fb8a0', trim: '#efe6d8', bays: ['bWb'], railing: 'wall', roof: ['stairs'] },
  ],
  [
    -14,
    { w: 11, d: 8, floors: 4, wall: '#d9b07a', trim: '#8a4a3a', bays: ['WwW', 'wWw'], roof: ['rods', 'tanks'] },
    {
      w: 11,
      d: 8,
      floors: 3,
      wall: '#8fa9c4',
      trim: '#e9edf0',
      bays: ['wbbw'],
      railing: '#e9edf2',
      roof: ['garden', 'tank'],
    },
  ],
  [
    14.6,
    {
      w: 9.4,
      d: 8,
      floors: 3,
      wall: '#a9c0b4',
      trim: '#efe6d8',
      bays: ['gwg'],
      railing: '#2f6f5a',
      roof: ['laundry', 'tank'],
    },
    {
      w: 9.4,
      d: 8,
      floors: 4,
      wall: '#d99f80',
      trim: '#f2e6d0',
      bays: ['bwb', 'wWw'],
      railing: '#8a3b2e',
      roof: ['stairs', 'dish'],
    },
  ],
  [
    25.6,
    { w: 10.4, d: 8, floors: 5, wall: '#c4b48f', trim: '#7a4a3a', bays: ['WWW'], roof: ['tanks', 'dish'] },
    {
      w: 10.4,
      d: 8,
      floors: 2,
      wall: '#b9a4c4',
      trim: '#efe6f2',
      bays: ['wbw'],
      railing: '#5a3f8f',
      roof: ['shed', 'laundry'],
    },
  ],
];

/** Walls at both ends, and the town behind everything: plain houses with painted windows, half lost in the haze. */
export function buildTown(s: StreetBuilder): void {
  const { put, rand } = s;
  for (const side of [-1, 1]) {
    const inward = (-side * Math.PI) / 2;
    // The slits between the houses are no place for a camera.
    for (const [z0, z1] of [
      [-31, -8.5],
      [9.9, 31],
    ])
      s.at(side * 42, 0, 0, inward).blockView({ x0: side * z0, x1: side * z1, y0: 0, y1: 9, z0: -8, z1: 0 });
    for (const [z, west, east] of ENDS) building(s.at(side * 42, 0, z, inward), side < 0 ? west : east);
    for (const [z, len] of [
      [-17.6, 25],
      [18.4, 20.4],
    ]) {
      const wall = s.at(side * 39, 0, z, inward);
      boundaryWall(wall, len, { h: 1.5, wall: side < 0 ? '#e0cfae' : '#cbd6cf' });
      wall.sign(
        {
          kind: 'wall',
          words: z < 0 ? 'গাছ লাগান, ছায়ায় ঘুমান' : 'রাস্তা আপনার, ময়লাও আপনার',
          bg: side < 0 ? '#efe3c6' : '#e3ebe4',
        },
        0,
        0.8,
        0.165,
        5.6,
        1.0,
      );
      posters(wall.at(0, 0, 0.155), 4.6, 0.82, [
        { words: 'নাটক', note: 'শেষ দৃশ্য আগে', bg: '#5a3f8f' },
        { words: 'মলম', note: 'লাগালেই উধাও', bg: '#d9480f' },
      ]);
    }
  }

  const walls = ['#d9b592', '#c9998a', '#a4bdb5', '#bba9c4', '#d9c79a', '#9fb3c8', '#c4b8a4'];
  const tower = (x: number, z: number, w: number, h: number, d: number, i: number) => {
    put(box(w, h, d), walls[i % walls.length], x, h / 2, z, { of: 'windows', view: false });
    put(box(w + 0.3, 0.3, d + 0.3), '#e9dfca', x, h, z, { view: false });
    put(tube(0.6, 0.75, 1.6, 7), '#25252e', x + w * 0.2, h + 0.9, z, { view: false });
    if (i % 3 === 0)
      put(box(w * 0.4, 2.4, d * 0.4), walls[(i + 2) % walls.length], x - w * 0.2, h + 1.2, z, { view: false });
  };
  let i = 0;
  for (let x = -66; x < 68; x += 9.4) {
    tower(x + rand() * 2, -47, 8, 11 + rand() * 12, 8, i++);
    tower(x + 4, -59, 9, 17 + rand() * 13, 8, i++);
    tower(x + rand() * 2, 50, 8, 10 + rand() * 13, 8, i++);
    tower(x + 4, 62, 9, 16 + rand() * 14, 8, i++);
  }
  for (const side of [-1, 1])
    for (const z of [-34, -24, -14, 16, 26, 36]) tower(side * (56 + rand() * 4), z, 9, 9 + rand() * 14, 8.4, i++);
}

/** Paper flags across the road, instanced. */
export function buildFlags(s: StreetBuilder): void {
  const { put, scene } = s;
  const lines = [
    [POLES[0], POLE_LINE, POLES[1], POLE_LINE],
    [LAMPS[2], LAMP_LINE, POLES[3], POLE_LINE],
    [POLES[4], POLE_LINE, POLES[5], POLE_LINE],
    [LAMPS[5], LAMP_LINE, POLES[6], POLE_LINE],
    [LAMPS[0], LAMP_LINE, LAMPS[1], LAMP_LINE],
  ];
  const per = 20;
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3));
  triangle.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8], 3));
  const flags = new THREE.InstancedMesh(
    triangle,
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    lines.length * per,
  );
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  let i = 0;
  for (const [x0, z0, x1, z1] of lines) {
    cable(put, [x0, 6.5, z0], [x1, 6.5, z1], 0.45, 0.012, '#f4efe2', { small: true });
    const turn = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
    for (let k = 0; k < per; k++) {
      const t = (k + 0.5) / per;
      matrix.makeRotationY(turn).setPosition(x0 + (x1 - x0) * t, 6.5 - 4 * t * (1 - t) * 0.45, z0 + (z1 - z0) * t);
      flags.setMatrixAt(i, matrix);
      flags.setColorAt(i++, color.set(['#ff5a8a', '#ffd23c', '#35c4c9', '#ff8a1f', '#a4d65e'][k % 5]));
    }
  }
  scene.add(flags);
  // A ball on the roof, lost years ago.
  put(ball(0.18, 10, 8), '#e2283c', -8.4, 3.8, -16, { small: true });
}
