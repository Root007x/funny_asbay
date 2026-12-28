import * as THREE from 'three';
import { tube } from '../../characters/shapes';
import type { Rng } from '../../core/random';
import type { SignLook } from '../signPainter';
import type { Place } from '../StreetBuilder';
import type { Surface } from '../surfaces';
import { box, rod } from './shapes';

/** Height of an upper floor, and of the ground floor. A person is 2.3 high. */
const FLOOR = 3.1;
const GROUND = 3.5;

export interface ShopFront {
  sign: SignLook;
  /** Whether the shutter is up, halfway or down. */
  open?: 'open' | 'half' | 'shut';
  shutter?: string;
  awning?: string;
  /** What stands on the shelves of an open shop. */
  goods?: readonly string[];
}

export interface BuildingPlan {
  w: number;
  d: number;
  /** Floors above the ground floor. */
  floors: number;
  wall: string;
  trim: string;
  of?: Surface;
  /** Shops along the street; without any there is a front door. */
  shops?: readonly ShopFront[];
  /** What the upper floors have on the street side, one letter each: w window, W wide window, b balcony, g balcony
   * with a grille up to the ceiling, . nothing. Repeats from floor to floor. */
  bays: readonly string[];
  /** Colour of the balconies' railings; 'wall' builds low walls instead. */
  railing?: string;
  /** Which sides can be seen: l left, r right, b back. */
  sides?: string;
  roof?: readonly ('tank' | 'tanks' | 'stairs' | 'rods' | 'laundry' | 'garden' | 'dish' | 'shed')[];
  /** A large sign over all floors or on the roof. */
  banner?: { look: SignLook; w: number; h: number; on: 'roof' | 'wall' };
  door?: string;
}

const LINEN = ['#ff6fa8', '#ffd23c', '#4f7cac', '#fffaf0', '#6fb84f', '#c8553d', '#c7a4cf'] as const;
const pick = <T>(rand: Rng, list: readonly T[]): T => list[Math.floor(rand() * list.length)];

/** Clothes on a line of length `len` along x. */
export function laundry(p: Place, x: number, y: number, z: number, len: number): void {
  rod(p.put, [x - len / 2, y, z], [x + len / 2, y, z], 0.015, '#f4efe2', { small: true, sides: 3 });
  for (let a = -len / 2 + 0.3; a < len / 2 - 0.2; a += 0.55 + p.rand() * 0.2) {
    const h = 0.4 + p.rand() * 0.45;
    p.put(box(0.42, h, 0.03), pick(p.rand, LINEN), x + a, y - h / 2, z, { small: true, rz: (p.rand() - 0.5) * 0.08 });
  }
}

/** One shop on the ground floor, centred at x on a wall at z = 0. */
export function shopFront(p: Place, x: number, w: number, h: number, shop: ShopFront): void {
  const { put, many, sign, block, floor, rand } = p;
  const { open = 'shut', shutter = '#8d99a3', goods = LINEN } = shop;
  const top = h - 0.85;
  const wide = w - 0.5;
  // The opening, its frame and the step before it.
  put(box(wide, top, 0.06), '#2c2a33', x, top / 2 + 0.1, 0.02, { view: false });
  for (const s of [-1, 1])
    put(box(0.16, top, 0.24), '#d9cfbd', x + (s * wide) / 2, top / 2 + 0.1, 0.1, { of: 'concrete' });
  put(box(w - 0.2, 0.16, 0.9), '#c9beab', x, 0.08, 0.45, { of: 'concrete' });
  floor(x, 0.45, w - 0.2, 0.9, 0.16);
  const down = open === 'shut' ? top : open === 'half' ? top * 0.45 : 0.28;
  put(box(wide - 0.1, down, 0.1), shutter, x, top + 0.1 - down / 2, 0.1, { of: 'shutter', view: false });
  if (open !== 'shut') {
    for (const y of [0.75, 1.35, 1.95]) {
      if (y > top - down) continue;
      put(box(wide - 0.3, 0.05, 0.1), '#8a5a2b', x, y, 0.08, { small: true });
      for (let a = -wide / 2 + 0.35; a < wide / 2 - 0.25; a += 0.27)
        put(box(0.2, 0.22 + rand() * 0.18, 0.08), pick(rand, goods), x + a, y + 0.18, 0.1, { small: true });
    }
    put(box(wide * 0.62, 0.85, 0.5), '#a5642a', x - wide * 0.14, 0.58, 0.5, { of: 'wood', view: false });
    put(box(wide * 0.66, 0.06, 0.58), '#6f4420', x - wide * 0.14, 1.03, 0.5, { small: true });
    block(x - wide * 0.14, 0.4, wide * 0.66, 0.8, { as: 'stall' });
    for (let i = 0; i < 3; i++)
      many('jar', x - wide * 0.34 + i * 0.36, 1.06, 0.5, { color: pick(rand, ['#e8b15a', '#c98a4b', '#f3dfa8']) });
    for (let i = 0; i < 4; i++)
      many('packets', x + wide * 0.16 + i * 0.25, top - down + 0.08, 0.22, { color: pick(rand, goods) });
  }
  sign(shop.sign, x, h - 0.42, 0.3, w - 0.24, 0.78);
  put(box(w - 0.2, 0.84, 0.16), '#3b3947', x, h - 0.42, 0.2, { view: false });
  if (shop.awning) {
    const n = Math.round(w / 0.5);
    for (let i = 0; i < n; i++)
      put(box(w / n, 0.05, 1.35), i % 2 ? '#fff3d6' : shop.awning, x - w / 2 + (w / n) * (i + 0.5), h - 1.08, 0.85, {
        rx: 0.28,
        view: false,
      });
    for (const s of [-1, 1])
      rod(put, [x + s * (w / 2 - 0.1), h - 1.25, 1.45], [x + s * (w / 2 - 0.1), h - 1.5, 0.1], 0.025, '#6c7178', {
        small: true,
      });
  }
}

function frontDoor(p: Place, x: number, trim: string, door: string): void {
  const { put, floor } = p;
  put(box(2.6, 2.75, 0.2), trim, x, 1.38, 0.08, { of: 'plaster', view: false });
  put(box(2.0, 2.45, 0.1), door, x, 1.27, 0.17, { view: false });
  put(box(0.05, 2.45, 0.04), '#1f1c26', x, 1.27, 0.23, { small: true });
  for (let i = 0; i < 9; i++) put(box(0.04, 0.8, 0.04), '#ffd98a', x - 0.8 + i * 0.2, 1.95, 0.23, { small: true });
  for (const s of [-1, 1]) {
    put(box(0.7, 0.75, 0.04), '#ffffff', x + s * 0.5, 0.75, 0.22, { small: true, of: 'tin' });
    put(tube(0.04, 0.04, 0.24, 6), '#ffd23c', x + s * 0.14, 1.35, 0.26, { small: true });
  }
  put(box(3, 0.12, 1.1), '#d9cfbd', x, 2.86, 0.5, { of: 'concrete', view: false });
  put(box(2.6, 0.18, 0.9), '#c9beab', x, 0.09, 0.5, { of: 'concrete' });
  floor(x, 0.5, 2.6, 0.9, 0.18);
  // Electricity meters.
  for (let i = 0; i < 3; i++) put(box(0.26, 0.36, 0.14), '#dfe4e2', x + 1.65 + i * 0.32, 1.9, 0.08, { small: true });
}

function balcony(p: Place, x: number, y: number, plan: BuildingPlan, caged: boolean): void {
  const { put, many, rand } = p;
  put(box(1.0, 2.2, 0.06), '#5d3a24', x - 0.45, y + 1.15, 0.03, { view: false });
  many('window', x + 0.75, y + 1.4, 0.0, { size: [0.7, 0.9, 1] });
  put(box(2.6, 0.14, 1.1), '#d9cfbd', x, y, 0.55, { of: 'concrete', view: false });
  if (plan.railing === 'wall') put(box(2.6, 0.85, 0.1), plan.trim, x, y + 0.48, 1.05, { of: 'plaster', view: false });
  else {
    many('railing', x, y + 0.06, 1.04, { color: plan.railing });
    for (const s of [-1, 1])
      many('railing', x + s * 1.2, y + 0.06, 0.52, { ry: Math.PI / 2, size: [0.42, 1, 1], color: plan.railing });
  }
  if (caged)
    for (let i = 0; i <= 8; i++)
      put(box(0.035, 2.1, 0.035), '#cfd5dc', x - 1.2 + i * 0.3, y + 1.95, 1.05, { small: true });
  const extra = rand();
  if (extra < 0.4) laundry(p, x, y + 2.3, 0.75, 2.2);
  if (extra > 0.3)
    for (let i = 0; i < 2; i++)
      many('pottedPlant', x - 0.8 + i * (0.5 + rand()), y + 0.08, 0.8, { size: 0.75, ry: rand() * 6 });
}

function roofThings(p: Place, plan: BuildingPlan, top: number): void {
  const { put, many, rand } = p;
  const { w, d, roof = [] } = plan;
  const small = { small: true } as const;
  for (const thing of roof) {
    if (thing === 'tank' || thing === 'tanks')
      for (let i = 0; i < (thing === 'tanks' ? 2 : 1); i++)
        many('waterTank', w * 0.28 - i * 1.6, top + 0.05, -d * 0.4, { size: 1.05 });
    else if (thing === 'stairs') {
      put(box(2.6, 2.3, 2.6), plan.wall, -w * 0.24, top + 1.15, -d * 0.45, { of: plan.of ?? 'plaster', view: false });
      put(box(3, 0.16, 3), '#d9cfbd', -w * 0.24, top + 2.36, -d * 0.45, { of: 'concrete', view: false });
      put(box(0.9, 1.8, 0.06), '#3f6c9b', -w * 0.24, top + 0.95, -d * 0.45 + 1.32, { view: false });
      many('waterTank', -w * 0.24, top + 2.44, -d * 0.45, { size: 0.85 });
    } else if (thing === 'rods') {
      // Columns left open for the floor that will be added one day.
      for (const x of [-w / 2 + 0.35, 0, w / 2 - 0.35]) {
        put(box(0.42, 0.9, 0.42), '#b9b1a4', x, top + 0.45, -0.4, { of: 'concrete', view: false });
        for (const [a, b] of [
          [-0.13, -0.13],
          [0.13, -0.13],
          [0.13, 0.13],
          [-0.13, 0.13],
        ])
          rod(
            put,
            [x + a, top + 0.8, -0.4 + b],
            [x + a * 1.5, top + 1.75 + rand() * 0.3, -0.4 + b * 1.5],
            0.025,
            '#8a4b32',
            { ...small, sides: 4 },
          );
      }
    } else if (thing === 'laundry') {
      for (const s of [-1, 1]) put(box(0.07, 1.7, 0.07), '#8a5a2b', s * w * 0.32, top + 0.85, -1.3, small);
      laundry(p, 0, top + 1.65, -1.3, w * 0.62);
    } else if (thing === 'garden') {
      for (let i = 0; i < w / 0.9; i++)
        many(i % 3 ? 'pottedPlant' : 'bush', -w / 2 + 0.6 + i * 0.85, top + (i % 3 ? 0.1 : 0.4), -0.55, {
          size: 0.9 + rand() * 0.6,
          ry: rand() * 6,
        });
    } else if (thing === 'dish') {
      put(new THREE.SphereGeometry(0.6, 12, 5, 0, Math.PI * 2, 0, 0.95), '#d5d9dc', w * 0.1, top + 1.1, -1, {
        rx: 2.4,
        small: true,
      });
      rod(put, [w * 0.1, top, -1], [w * 0.1, top + 1.1, -1], 0.04, '#6c7178', small);
    } else {
      // A room of tin, let to students.
      put(box(w * 0.42, 2, d * 0.4), '#5f9ea0', w * 0.18, top + 1, -d * 0.35, { of: 'tin', view: false });
      put(box(w * 0.48, 0.08, d * 0.46), '#a8703f', w * 0.18, top + 2.1, -d * 0.35, {
        of: 'tin',
        rx: 0.08,
        view: false,
      });
    }
  }
}

/** How far balconies reach out over the street, and how low they hang. */
const BALCONY = 0.9;
const UNDER_BALCONY = GROUND - 0.1;
/** Higher than the highest house, so that the camera never drops in from above. */
const OVER_ROOFS = 24;

/**
 * Makes a row of houses of length `len` along x, with their fronts at z = 0, one flush wall for the camera. Otherwise it
 * would slip into the slits between them, and be stuck there when the player walks on.
 */
export function blockSlits(p: Place, len: number): void {
  const row = { x0: -len / 2, x1: len / 2, y1: OVER_ROOFS, z0: -8 };
  p.blockView({ ...row, y0: 0, z1: 0.2 });
  p.blockView({ ...row, y0: UNDER_BALCONY, z1: BALCONY });
}

/**
 * A house of concrete, seen from +z, with its front at z = 0. Its plan decides what it looks like, and chance the small
 * things: linen, plants, air conditioners.
 */
export function building(p: Place, plan: BuildingPlan): void {
  const { put, many, sign, block, blockView, rand } = p;
  const { w, d, floors, wall, trim, of = 'plaster', shops = [], bays, sides = '' } = plan;
  const top = GROUND + floors * FLOOR;
  const quiet = { view: false } as const;
  put(box(w, top, d), wall, 0, top / 2, -d / 2, { of, view: false });
  // With the door frames, shutters and shelves on its front.
  block(0, -d / 2 + 0.1, w, d + 0.2, { as: 'building' });
  blockView({ x0: -w / 2, x1: w / 2, y0: 0, y1: top + 0.8, z0: -d, z1: 0.2 });
  // The balconies stick out above people's heads: who stands at the wall is under them, not in them.
  if (floors) blockView({ x0: -w / 2, x1: w / 2, y0: UNDER_BALCONY, y1: top + 0.8, z0: -d, z1: BALCONY });

  // Floor slabs and corner columns, a little proud of the wall.
  for (let i = 0; i <= floors; i++)
    put(box(w + 0.2, 0.2, d + 0.2), trim, 0, GROUND + i * FLOOR, -d / 2, { of: 'concrete', view: false });
  for (const s of [-1, 1])
    put(box(0.36, top, 0.36), trim, s * (w / 2 - 0.12), top / 2, -0.12, { of: 'concrete', view: false });
  // The parapet.
  put(box(w + 0.1, 0.7, 0.14), wall, 0, top + 0.42, -0.05, { of, ...quiet });
  put(box(w + 0.2, 0.1, 0.24), trim, 0, top + 0.8, -0.05, quiet);
  for (const s of [-1, 1]) put(box(0.14, 0.7, d), wall, s * (w / 2), top + 0.42, -d / 2, { of, ...quiet });

  if (shops.length) {
    const each = (w - 0.5) / shops.length;
    shops.forEach((shop, i) => shopFront(p, -w / 2 + 0.25 + each * (i + 0.5), each, GROUND, shop));
  } else {
    frontDoor(p, -w * 0.18, trim, plan.door ?? '#6b3a1c');
    many('window', w * 0.3, 1.75, 0);
  }

  for (let i = 0; i < floors; i++) {
    const bay = bays[i % bays.length];
    const y = GROUND + i * FLOOR;
    const each = (w - 0.8) / bay.length;
    [...bay].forEach((kind, k) => {
      const x = -w / 2 + 0.4 + each * (k + 0.5);
      if (kind === 'w') many('window', x, y + 1.6, 0);
      else if (kind === 'W') many('wideWindow', x, y + 1.6, 0);
      else if (kind === 'b' || kind === 'g') balcony(p, x, y + 0.02, plan, kind === 'g');
      if ((kind === 'w' || kind === 'W') && rand() < 0.3) many('airConditioner', x + 0.1, y + 0.42, 0);
      if (kind === '.' && rand() < 0.7) many('ventilator', x, y + 2.1, 0);
    });
  }
  for (const [letter, s] of [
    ['l', -1],
    ['r', 1],
  ] as const) {
    if (!sides.includes(letter)) continue;
    const side = p.at((s * w) / 2, 0, -d / 2, (s * Math.PI) / 2);
    for (let i = 0; i <= floors; i++)
      for (const x of d > 6 ? [-d * 0.26, d * 0.26] : [0]) {
        if (rand() < 0.25) continue;
        side.many('window', x, (i ? GROUND + (i - 1) * FLOOR : 0) + 1.75, 0);
        if (rand() < 0.25) side.many('airConditioner', x, (i ? GROUND + (i - 1) * FLOOR : 0) + 0.6, 0);
      }
    rod(side.put, [d * 0.44, 0, 0.1], [d * 0.44, top, 0.1], 0.07, '#8f8a80', quiet);
  }
  if (sides.includes('b')) {
    const back = p.at(0, 0, -d, Math.PI);
    back.put(box(1.2, 2.4, 0.08), '#5d3a24', w * 0.2, 1.25, 0.02, quiet);
    back.put(box(1.5, 0.1, 0.7), trim, w * 0.2, 2.62, 0.35, { of: 'concrete', view: false });
    back.many('window', -w * 0.24, 1.85, 0);
    back.many('pottedPlant', w * 0.2 + 1, 0, 0.35);
  }
  rod(put, [w / 2 - 0.5, 0.1, 0.12], [w / 2 - 0.5, top, 0.12], 0.06, '#a49d90', quiet);

  roofThings(p, plan, top + 0.1);
  const { banner } = plan;
  if (banner?.on === 'wall') {
    sign(banner.look, 0, top - banner.h / 2 - 0.3, 1.14, banner.w, banner.h);
    put(box(banner.w + 0.2, banner.h + 0.2, 0.1), '#3b3947', 0, top - banner.h / 2 - 0.3, 1.07, quiet);
  } else if (banner) {
    sign(banner.look, 0, top + 1.2 + banner.h / 2, -0.23, banner.w, banner.h);
    put(box(banner.w + 0.2, banner.h + 0.2, 0.1), '#3b3947', 0, top + 1.2 + banner.h / 2, -0.3, quiet);
    for (const s of [-1, -0.33, 0.33, 1])
      rod(
        put,
        [s * banner.w * 0.46, top, -0.4],
        [s * banner.w * 0.46, top + 1.2 + banner.h, -0.4],
        0.05,
        '#6c7178',
        quiet,
      );
  }
}
