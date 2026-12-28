import * as THREE from 'three';
import { ball, tube } from '../../characters/shapes';
import type { Place } from '../StreetBuilder';
import { box } from './shapes';

export interface Prefab {
  /** Left out far from the camera. */
  small: boolean;
  shadow: boolean;
  /** Set for what one bumps into: its radius, and its height if one can stand on it. */
  solid?: { r: number; top?: number };
  draw: (put: Place['put']) => void;
}

const FRAME = '#e9e2d2';
const STEEL = '#cfd5dc';

/** A window on a wall at z = 0: frame, dark glass, grille, sill and a concrete sunshade. */
const pane =
  (w: number, h: number, bars: number): Prefab['draw'] =>
  (put) => {
    put(new THREE.PlaneGeometry(w, h), '#33495c', 0, 0, 0.02);
    put(new THREE.PlaneGeometry(w * 0.46, h * 0.9), '#4d6c84', -w * 0.24, 0, 0.03);
    for (const s of [-1, 1]) {
      put(box(0.09, h + 0.1, 0.1), FRAME, (s * w) / 2, 0, 0.05);
      put(box(w, 0.09, 0.1), FRAME, 0, (s * h) / 2, 0.05);
    }
    for (let i = 1; i < bars; i++) put(new THREE.PlaneGeometry(0.035, h), STEEL, -w / 2 + (w * i) / bars, 0, 0.09);
    for (const y of [-0.22, 0.22]) put(new THREE.PlaneGeometry(w, 0.035), STEEL, 0, y * h, 0.095);
    put(box(w + 0.3, 0.08, 0.2), '#d9cfbd', 0, -h / 2 - 0.08, 0.1, { of: 'concrete' });
    put(box(w + 0.5, 0.1, 0.55), '#d9cfbd', 0, h / 2 + 0.16, 0.27, { of: 'concrete' });
  };

/** Leaves round a point: blades that lean outward. */
const blades = (put: Place['put'], count: number, len: number, y: number, colors: readonly string[]) => {
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const lean = 0.35 + (i % 3) * 0.28;
    const blade = new THREE.ConeGeometry(len * 0.16, len, 4, 1, true);
    blade
      .translate(0, len / 2, 0)
      .scale(1, 1, 0.3)
      .rotateX(lean)
      .rotateY(a);
    put(blade, colors[i % colors.length], 0, y, 0);
  }
};

/** A lumpy cloud of leaves, lighter on top. */
const leaves: Prefab['draw'] = (put) => {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.9 + 0.13 * Math.sin(x * 5.1 + y * 3.3) * Math.sin(z * 4.7 + y * 6.1) + 0.05 * Math.sin(x * 11 + z * 13);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  // It comes without an index, so every facet gets its own light.
  g.computeVertexNormals();
  const facet = g.attributes.normal;
  // Half round, half faceted: a soft crown that still has leaves in it.
  for (let i = 0; i < p.count; i++) {
    const round = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
    const n = new THREE.Vector3().fromBufferAttribute(facet, i).lerp(round, 0.6).normalize();
    facet.setXYZ(i, n.x, n.y, n.z);
  }
  // Three tones, by height, as the light falls into a crown.
  const tones: [string, number, number][] = [
    ['#8fae7c', -2, -0.25],
    ['#c6dcae', -0.25, 0.35],
    ['#ffffff', 0.35, 2],
  ];
  const q = g.attributes.position;
  const n = g.attributes.normal;
  for (const [color, low, high] of tones) {
    const points: number[] = [];
    const normals: number[] = [];
    for (let i = 0; i < q.count; i += 3) {
      const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3;
      if (y < low || y >= high) continue;
      for (let k = i; k < i + 3; k++) {
        points.push(q.getX(k), q.getY(k), q.getZ(k));
        normals.push(n.getX(k), n.getY(k), n.getZ(k));
      }
    }
    const part = new THREE.BufferGeometry();
    part.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    part.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    put(part, color, 0, 0, 0);
  }
  g.dispose();
};

/** Things that stand about in numbers. White parts take the tint they are given. */
export const PREFABS = {
  window: { small: false, shadow: false, draw: pane(1.25, 1.35, 6) },
  wideWindow: { small: false, shadow: false, draw: pane(2, 1.35, 9) },
  ventilator: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(box(0.6, 0.5, 0.06), FRAME, 0, 0, 0.03);
      for (let i = 0; i < 4; i++) put(new THREE.PlaneGeometry(0.48, 0.06), '#2f3d49', 0, -0.16 + i * 0.11, 0.065);
    },
  },
  /** 2.4 wide, standing on a balcony's edge. */
  railing: {
    small: false,
    shadow: false,
    draw: (put) => {
      put(box(2.4, 0.07, 0.08), '#ffffff', 0, 0.95, 0);
      put(box(2.4, 0.05, 0.05), '#ffffff', 0, 0.1, 0);
      for (let i = 0; i <= 10; i++)
        put(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 3, 1, true), '#ffffff', -1.16 + i * 0.232, 0.5, 0);
      for (let i = 0; i < 5; i++) put(new THREE.RingGeometry(0.08, 0.12, 8), '#ffffff', -0.93 + i * 0.465, 0.56, 0.035);
    },
  },
  airConditioner: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(box(0.95, 0.62, 0.36), '#e9ebe6', 0, 0, 0.26);
      put(new THREE.CircleGeometry(0.23, 14), '#59636b', -0.16, 0, 0.445);
      put(new THREE.RingGeometry(0.1, 0.13, 10), '#cfd5dc', -0.16, 0, 0.45);
      put(box(0.03, 0.44, 0.02), '#a8b0b3', 0.3, 0, 0.445);
      for (const s of [-1, 1]) put(box(0.05, 0.05, 0.5), '#6c7178', s * 0.34, -0.34, 0.22);
    },
  },
  /** The black plastic tank that stands on every roof. */
  waterTank: {
    small: false,
    shadow: true,
    draw: (put) => {
      put(tube(0.62, 0.62, 1.05, 11), '#25252e', 0, 0.62, 0);
      put(new THREE.CylinderGeometry(0.24, 0.62, 0.24, 11, 1, true), '#30303c', 0, 1.26, 0);
      put(tube(0.24, 0.24, 0.1, 8), '#1b1b22', 0, 1.42, 0);
      for (const y of [0.3, 0.6, 0.9])
        put(new THREE.CylinderGeometry(0.645, 0.655, 0.06, 11, 1, true), '#3a3a47', 0, y, 0);
      for (const [x, z] of [
        [-0.4, -0.4],
        [0.4, -0.4],
        [0.4, 0.4],
        [-0.4, 0.4],
      ])
        put(box(0.16, 0.12, 0.16), '#a4553d', x, 0.05, z, { of: 'brick' });
    },
  },
  /** The plastic armchair of every tea stall. */
  chair: {
    small: false,
    shadow: true,
    solid: { r: 0.36 },
    draw: (put) => {
      put(box(0.62, 0.06, 0.58), '#ffffff', 0, 0.52, 0);
      put(box(0.6, 0.1, 0.06), '#ffffff', 0, 1.12, -0.32, { rx: -0.16 });
      for (let i = 0; i < 4; i++) put(box(0.08, 0.56, 0.04), '#ffffff', -0.21 + i * 0.14, 0.82, -0.29, { rx: -0.16 });
      for (const s of [-1, 1]) {
        put(box(0.07, 0.05, 0.56), '#ffffff', s * 0.34, 0.78, -0.02);
        put(box(0.06, 0.8, 0.06), '#ffffff', s * 0.33, 0.4, 0.25, { rx: -0.06 });
        put(box(0.06, 0.55, 0.06), '#ffffff', s * 0.3, 0.27, -0.26, { rx: 0.1 });
      }
    },
  },
  stool: {
    small: false,
    shadow: true,
    solid: { r: 0.27, top: 0.53 },
    draw: (put) => {
      put(tube(0.24, 0.27, 0.06, 12), '#ffffff', 0, 0.5, 0);
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        put(box(0.07, 0.5, 0.05), '#ffffff', Math.cos(a) * 0.2, 0.25, Math.sin(a) * 0.2, { ry: -a });
      }
    },
  },
  /** An open round basket of plastic. */
  basket: {
    small: true,
    shadow: false,
    solid: { r: 0.36, top: 0.3 },
    draw: (put) => {
      put(new THREE.CylinderGeometry(0.36, 0.28, 0.3, 12, 1, true), '#ffffff', 0, 0.15, 0);
      put(new THREE.CylinderGeometry(0.27, 0.34, 0.28, 12, 1, true).scale(-1, 1, 1), '#c9c9c9', 0, 0.15, 0);
      put(new THREE.TorusGeometry(0.36, 0.03, 4, 14).rotateX(Math.PI / 2), '#ffffff', 0, 0.3, 0);
      put(new THREE.CircleGeometry(0.3, 12).rotateX(-Math.PI / 2), '#8a7a5c', 0, 0.16, 0);
    },
  },
  /** A plastic bottle crate. */
  crate: {
    small: false,
    shadow: true,
    solid: { r: 0.34, top: 0.42 },
    draw: (put) => {
      for (const s of [-1, 1]) {
        put(box(0.7, 0.42, 0.05), '#ffffff', 0, 0.21, s * 0.24);
        put(box(0.05, 0.42, 0.48), '#ffffff', s * 0.33, 0.21, 0);
        put(box(0.5, 0.12, 0.06), '#7d7d7d', 0, 0.3, s * 0.245);
      }
      for (let i = 0; i < 6; i++)
        put(tube(0.03, 0.075, 0.42, 6), '#4a3222', -0.2 + (i % 3) * 0.2, 0.3, i < 3 ? -0.1 : 0.1);
    },
  },
  /** Any round fruit or vegetable. */
  fruit: { small: true, shadow: false, draw: (put) => put(ball(0.15, 7, 5), '#ffffff', 0, 0, 0) },
  /** Anything long: aubergines, gourds, bananas. */
  gourd: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(ball(0.1, 6, 6).scale(1, 2.6, 1).rotateZ(1.25), '#ffffff', 0, 0, 0);
      put(tube(0.02, 0.04, 0.1, 5), '#6f9a4a', 0.27, 0.09, 0, { rz: -0.4 });
    },
  },
  /** A bunch of greens. */
  greens: { small: true, shadow: false, draw: (put) => blades(put, 8, 0.34, 0, ['#5ea33f', '#7cbf4c', '#3f8a3a']) },
  fish: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(ball(0.11, 7, 5).scale(2.6, 0.7, 1), '#d3dde6', 0, 0, 0);
      put(new THREE.ConeGeometry(0.1, 0.18, 4).rotateZ(Math.PI / 2).scale(1, 0.4, 1.4), '#8d9fb0', -0.33, 0, 0);
    },
  },
  glass: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(tube(0.075, 0.055, 0.19, 7), '#d9efff', 0, 0.095, 0);
      put(tube(0.079, 0.066, 0.12, 7), '#b4581c', 0, 0.075, 0);
    },
  },
  jar: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(tube(0.15, 0.15, 0.4, 10), '#ffffff', 0, 0.2, 0);
      put(tube(0.154, 0.154, 0.1, 10), '#dff0ee', 0, 0.35, 0);
      put(tube(0.16, 0.16, 0.08, 10), '#e2283c', 0, 0.44, 0);
    },
  },
  /** A strip of small packets, as they hang in every shop. */
  packets: {
    small: true,
    shadow: false,
    draw: (put) => {
      for (let i = 0; i < 6; i++) put(box(0.2, 0.17, 0.03), i % 2 ? '#fff3c4' : '#ffffff', 0, -0.1 - i * 0.19, 0);
    },
  },
  bulb: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(ball(0.07, 7, 5), '#ffffff', 0, -0.07, 0);
      put(tube(0.035, 0.035, 0.07, 5), '#3b3947', 0, 0.02, 0);
    },
  },
  pottedPlant: {
    small: true,
    shadow: false,
    solid: { r: 0.26 },
    draw: (put) => {
      put(tube(0.24, 0.17, 0.34, 10), '#b9573a', 0, 0.17, 0);
      put(tube(0.27, 0.27, 0.07, 10), '#c9684a', 0, 0.34, 0);
      blades(put, 11, 0.6, 0.34, ['#4f9d45', '#6fb84f', '#3f8a4a']);
    },
  },
  bush: {
    small: true,
    shadow: false,
    draw: (put) => blades(put, 14, 0.75, 0, ['#4f9d45', '#6fb84f', '#3f8a4a', '#87c057']),
  },
  flower: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(box(0.03, 0.4, 0.03), '#4f8a3a', 0, 0.2, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        put(ball(0.07, 5, 4), '#ffffff', Math.cos(a) * 0.08, 0.42, Math.sin(a) * 0.08);
      }
      put(ball(0.05, 5, 4), '#ffd23c', 0, 0.45, 0);
    },
  },
  leaves: { small: false, shadow: true, draw: leaves },
  sack: {
    small: false,
    shadow: true,
    solid: { r: 0.42, top: 0.7 },
    draw: (put) => {
      put(ball(0.4, 10, 8).scale(1.15, 0.85, 0.9), '#ffffff', 0, 0.32, 0);
      put(tube(0.13, 0.2, 0.16, 8), '#e6dcc4', 0, 0.68, 0);
    },
  },
  /** The crows that own the town. */
  crow: {
    small: true,
    shadow: false,
    draw: (put) => {
      put(ball(0.11, 8, 6).scale(1, 0.95, 1.8), '#24222b', 0, 0.13, 0);
      put(ball(0.085, 8, 6), '#4a4853', 0, 0.25, 0.16);
      put(new THREE.ConeGeometry(0.03, 0.14, 5).rotateX(Math.PI / 2), '#15141a', 0, 0.24, 0.29);
      put(box(0.09, 0.02, 0.24), '#1b1a21', 0, 0.12, -0.27, { rx: 0.25 });
    },
  },
} satisfies Record<string, Prefab>;

export type PrefabName = keyof typeof PREFABS;
