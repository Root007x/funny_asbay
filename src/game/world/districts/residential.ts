import { ball } from '../../characters/shapes';
import { blockSlits, building, laundry, type BuildingPlan } from '../kit/building';
import {
  bench,
  cat,
  dustbin,
  electricPole,
  flowerBed,
  lamp,
  posters,
  pump,
  rubbish,
  tree,
  wires,
} from '../kit/furniture';
import { box, rod } from '../kit/shapes';
import { bicycle, flatVan, motorcycle, rickshaw } from '../kit/vehicles';
import type { StreetBuilder } from '../StreetBuilder';

/** Where the fronts of the houses are: a little behind the line people can walk to. */
const FRONTS = -32.2;

/** The houses from west to east, no two alike. */
const HOUSES: readonly (readonly [x: number, plan: BuildingPlan])[] = [
  [
    -33.4,
    {
      ...{ w: 9.2, d: 8, floors: 4, wall: '#d99a8c', trim: '#f0e3cc', bays: ['gwg', 'bwb'], railing: '#3f6c5a' },
      roof: ['stairs', 'laundry', 'tank'],
    },
  ],
  [
    -23.6,
    {
      ...{ w: 8.8, d: 8, floors: 3, wall: '#8fb4c9', trim: '#e9edf0', bays: ['wbw'], railing: 'wall', door: '#2f5f7a' },
      roof: ['garden', 'tanks'],
    },
  ],
  [
    -13.6,
    {
      ...{ w: 9.6, d: 8, floors: 5, wall: '#d9c48a', trim: '#b5673f', bays: ['bWb', 'wWb', 'bWw'], railing: '#8a3b2e' },
      roof: ['rods', 'stairs', 'dish'],
    },
  ],
  // The old house, from before the flats.
  [
    -4.2,
    {
      ...{ w: 7.6, d: 8, floors: 1, wall: '#b5573f', trim: '#ecdcbb', of: 'brick', bays: ['wbw'], railing: '#2f6f5a' },
      ...{ sides: 'l', door: '#1f6f5a', roof: ['garden', 'laundry'] },
    },
  ],
  [
    8.2,
    {
      ...{ w: 8.8, d: 8, floors: 4, wall: '#a9c79a', trim: '#f0ead8', bays: ['gWg', 'wWw'], railing: '#e9edf2' },
      ...{ sides: 'l', door: '#7a4a2a', roof: ['tanks', 'laundry', 'shed'] },
    },
  ],
  [
    18,
    {
      ...{ w: 9.4, d: 8, floors: 3, wall: '#e3b7a0', trim: '#8a4a3a', bays: ['bwwb'], railing: '#26547c' },
      roof: ['garden', 'stairs'],
    },
  ],
  [
    27.4,
    {
      ...{ w: 8.6, d: 8, floors: 5, wall: '#b6a6cc', trim: '#efe6f2', bays: ['wbw', 'gbg'], railing: '#5a3f8f' },
      ...{ door: '#4a2f6a', roof: ['tank', 'dish', 'laundry'] },
    },
  ],
  [
    36.2,
    {
      ...{
        w: 8,
        d: 8,
        floors: 2,
        wall: '#d6d0c2',
        trim: '#9aa5a0',
        of: 'concrete',
        bays: ['WW', 'bw'],
        railing: '#8f95a3',
      },
      roof: ['rods', 'shed'],
    },
  ],
];

/** The residential street behind the shops: flats, plants, parked bicycles, and a cricket match in the road. */
export function buildResidential(s: StreetBuilder): void {
  const { put, many, hide, sign, block, blockRound } = s;
  const small = { small: true } as const;
  for (const [x, plan] of HOUSES) building(s.at(x, 0, FRONTS), plan);
  // No camera in the slits between them.
  blockSlits(s.at(0, 0, FRONTS), 88);

  // A dead end between two houses: a gate, a garden, a coconut palm.
  const yard = s.at(1.7, 0, FRONTS);
  yard.put(box(4.1, 2.1, 0.2), '#d9cdb4', 0, 1.05, -0.4, { of: 'plaster' });
  yard.put(box(2.2, 2.3, 0.1), '#2f6f5a', 0, 1.2, -0.27, { of: 'tin', view: false });
  yard.sign({ kind: 'board', words: 'কুকুর হইতে সাবধান', note: '(কুকুর নাই)', bg: '#26547c' }, 0, 1.75, -0.2, 1.7, 0.5);
  yard.block(0, -0.35, 4.1, 0.3, { as: 'wall' });
  tree(yard.at(-0.6, 0, -2.6), 'palm', 1.25);
  tree(yard.at(1.1, 0, -2.2), 'banana');
  laundry(yard, 0, 4.6, -1.6, 3.8);

  // Poles and wires along the fronts, lamps between them.
  const poles = [-38.6, -18.6, 3.5, 22.8, 38.8];
  poles.forEach((x, i) => {
    electricPole(s.at(x, 0, -30.8), { height: 8, transformer: i === 2 });
    if (i) wires(s, [poles[i - 1], -30.8], [x, -30.8], 8);
  });
  for (const x of [-28.4, -9, 13.2, 32]) lamp(s.at(x, 0, -30.6), 5);

  motorcycle(s.at(-26.4, 0, -30.2, 0.12));
  motorcycle(s.at(23.9, 0, -29.9, Math.PI / 2), { color: '#26547c' });
  bicycle(s.at(-7, 0, -31), { color: '#2f8f5b' });
  bicycle(s.at(15.6, 0, -31), { color: '#d9480f' });
  rickshaw(s.at(-16.4, 0, -22.4), { hood: '#e2283c', seat: '#35c4c9', body: '#2f8f5b' });
  hide(-14.2, -21.4, 1, -0.5);

  // Somebody is moving house, with everything on one cart.
  const move = s.at(13, 0, -23.4, 0.04);
  flatVan(move);
  move.put(box(1.7, 0.3, 1.1), '#fff3d6', -0.6, 1.2, 0, { view: false });
  move.put(box(0.6, 1.3, 0.9), '#8a5a2b', -1.1, 1.95, 0, { of: 'wood' });
  move.put(box(0.7, 0.6, 0.7), '#4f7cac', -0.25, 1.65, 0.1, small);
  move.many('chair', -0.2, 1.95, 0, { color: '#d8304a', ry: 2 });
  move.many('pottedPlant', 0.12, 1.35, -0.4);
  hide(12.4, -21.8, -1.8, 0);

  // The pitch: three stumps, a bat, and the window it is always about.
  for (const z of [-0.14, 0, 0.14]) put(box(0.06, 0.85, 0.06), '#e8c98a', -8, 0.42, -25 + z, small);
  blockRound(-8, -25, 0.2);
  put(box(0.16, 0.7, 0.07), '#d9a45a', -7.4, 0.05, -25.6, { rx: Math.PI / 2, rz: 0.6, ...small });
  put(ball(0.09, 8, 6), '#b5232f', 3.4, 0.09, -25.2, small);
  put(box(0.5, 0.36, 0.3), '#8f95a3', 5.6, 0.18, -25, small);
  block(5.6, -25, 0.5, 0.3, { top: 0.36 });
  put(box(0.5, 0.02, 0.06), '#efe6cd', -7.2, 0.03, -25, { ry: Math.PI / 2, sx: 4, ...small });
  sign(
    { kind: 'wall', words: 'এখানে ক্রিকেট নিষেধ', note: 'বল ফেরত নাই', bg: '#f0ead8' },
    5.3,
    1.1,
    FRONTS + 0.03,
    1.9,
    0.9,
  );

  flowerBed(s.at(-20.6, 0, -30.6), 2.6, 0.8);
  flowerBed(s.at(30, 0, -30.6), 2.4, 0.8);
  bench(s.at(-24.4, 0, -21.6, Math.PI));
  bench(s.at(8, 0, -30.8));
  dustbin(s.at(20.3, 0, -30.4), '#26547c');
  rubbish(s.at(-37, 0, -29.6));
  pump(s.at(1.7, 0, -30.4));
  for (let i = 0; i < 9; i++) many('pottedPlant', -37.4 + i * 9.1, 0, -31.7, { ry: i, size: 1.1 });
  cat(s.at(-20.2, 2.14, -19.9, Math.PI));
  posters(s.at(-28.7, 0, FRONTS), 0, 1.5, [{ words: 'টু-লেট', note: 'ছোট পরিবার, বড় ভাড়া', bg: '#1b7f4d' }]);

  tree(s.at(-9.8, 0, -22.4), 'flame');
  tree(s.at(24.6, 0, -23), 'shade', 0.9);
  tree(s.at(36.6, 0, -28.9), 'banana');
  hide(-9.6, -23.9, 0.9, 0);
  hide(24.8, -24.5, -0.9, 0);
  hide(31.8, -28.6, 0, 1.0);
  hide(-32, -21.4, -1.8, 0);
  rod(put, [-37.4, 0, -22.2], [-37.4, 3.2, -22.2], 0.05, '#5d6b74', { view: false });
  blockRound(-37.4, -22.2, 0.12, { as: 'pole' });
  s.at(-37.4, 0, -22.2).sign(
    { kind: 'board', words: 'আবাসিক এলাকা', note: 'আস্তে ঝগড়া করুন', bg: '#26547c' },
    0,
    2.8,
    0.06,
    2.0,
    0.7,
  );
  put(box(2.06, 0.76, 0.08), '#3b3947', -37.4, 2.8, -22.2, { view: false });
}
