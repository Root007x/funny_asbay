import { ball, tube } from '../../characters/shapes';
import { building, type ShopFront } from '../kit/building';
import { rubbish, umbrella } from '../kit/furniture';
import type { PrefabName } from '../kit/prefabs';
import { box, rbox, rod } from '../kit/shapes';
import { flatVan } from '../kit/vehicles';
import type { SignLook } from '../signPainter';
import type { Place, StreetBuilder } from '../StreetBuilder';

/** One heap on a stall: what it is and its colours. */
type Heap = readonly [kind: PrefabName, ...colors: string[]];

const TOMATO: Heap = ['fruit', '#e2382c', '#ee5a2f'];
const LIME: Heap = ['fruit', '#8cc63f', '#a4d65e'];
const MANGO: Heap = ['fruit', '#ffb52e', '#ffd04a', '#d9c23a'];
const ORANGE: Heap = ['fruit', '#ff8a1f', '#ff9d3a'];
const ONION: Heap = ['fruit', '#b5557a', '#c46a86'];
const POTATO: Heap = ['fruit', '#c9a56a', '#b8935a'];
const AUBERGINE: Heap = ['gourd', '#5b2f7a', '#6d3a8f'];
const GOURD: Heap = ['gourd', '#6fa844', '#86bd52'];
const BANANA: Heap = ['gourd', '#ffd84a', '#f2c832'];
const GREENS: Heap = ['greens', '#ffffff'];
const FISH: Heap = ['fish', '#ffffff', '#cfd9e6', '#e6d6cf'];

interface Stall {
  awning: string;
  heaps: readonly [Heap, Heap, Heap];
  words?: string;
  price?: string;
}

/** A stall 3 wide and 1.4 deep, open to +z: a sloping counter, a striped awning, heaps of goods, scales. */
function stall(p: Place, { awning, heaps, words, price }: Stall): void {
  const { put, many, sign, block, blockSight, rand } = p;
  const small = { small: true } as const;
  put(box(3, 0.72, 1.3), '#96602f', 0, 0.36, -0.05, { of: 'wood' });
  put(box(3.05, 0.08, 1.5), '#b47a40', 0, 0.82, 0.02, { of: 'wood', rx: 0.16, view: false });
  put(box(3.05, 0.16, 0.05), '#7d4a1e', 0, 0.76, 0.78, small);
  for (const x of [-1.48, 1.48])
    for (const z of [-0.85, 0.95]) rod(put, [x, 0, z], [x, z < 0 ? 2.75 : 2.35, z], 0.05, '#a88a4f');
  for (let i = 0; i < 6; i++) {
    const x = -1.45 + i * 0.58;
    put(box(0.58, 0.05, 2.35), i % 2 ? '#fff3d6' : awning, x, 2.6, 0.05, { rx: 0.21, view: i === 0 });
    put(box(0.56, 0.2, 0.03), i % 2 ? '#fff3d6' : awning, x, 2.26, 1.2, small);
  }
  heaps.forEach(([kind, ...colors], h) => {
    const x = -0.98 + h * 0.98;
    // Each heap lies on its own mat, in rows that lean on one another.
    put(box(0.88, 0.05, 0.95), ['#4f8fd0', '#e2283c', '#2f8f5b'][h], x, 0.9, 0.12, { rx: 0.16, small: true });
    const round = kind === 'fruit';
    const [cols, rows] = round ? [3, 3] : kind === 'greens' ? [2, 2] : [1, 4];
    for (let layer = 0; layer < (round ? 2 : 1); layer++)
      for (let i = 0; i < cols - layer; i++)
        for (let k = 0; k < rows - layer; k++) {
          const z = 0.42 - k * 0.27 - layer * 0.13;
          many(kind, x + (i - (cols - layer - 1) / 2) * 0.28, 1.05 - z * 0.16 + layer * 0.21, z + 0.06, {
            ...{ color: colors[Math.floor(rand() * colors.length)], ry: round ? rand() * 6 : (rand() - 0.5) * 0.4 },
            size: 0.95 + rand() * 0.15,
          });
        }
    put(box(0.3, 0.2, 0.02), '#fff8e0', x + 0.24, 1.12, 0.55, { rx: -0.2, small: true });
  });
  // The scales, which are never wrong in the customer's favour.
  rod(put, [-1.2, 2.45, 0.6], [-1.2, 1.9, 0.6], 0.012, '#5d6b74', small);
  put(box(0.7, 0.04, 0.04), '#5d6b74', -1.2, 1.9, 0.6, { rz: 0.08, small: true });
  for (const s of [-1, 1]) {
    rod(put, [-1.2 + s * 0.33, 1.9, 0.6], [-1.2 + s * 0.33, 1.6, 0.6], 0.008, '#5d6b74', { small: true, sides: 3 });
    put(tube(0.16, 0.08, 0.05, 10), '#c3ccd6', -1.2 + s * 0.33, 1.58, 0.6, small);
  }
  if (words) {
    sign({ words, bg: '#7a1f4d', flowers: false }, 0.25, 2.02, 1.12, 2.3, 0.44);
    put(box(2.36, 0.48, 0.03), '#3b3947', 0.25, 2.02, 1.09, small);
  }
  if (price) sign({ kind: 'menu', words: 'দাম', note: price }, 1.1, 0.4, 0.615, 0.6, 0.62);
  many('basket', -1.0, 0, -1.05, { color: '#4f8fd0' });
  if (rand() < 0.6) many('basket', 0.2, 0, -1.05, { color: '#e2283c' });
  block(0, 0.05, 3.1, 1.9, { as: 'stall' });
  // The counter with the heaps on it: too low to hide who stands behind it, but not who crouches there.
  blockSight({ x0: -1.5, x1: 1.5, y0: 0, y1: 1.3, z0: -0.7, z1: 0.65 });
}

/** Sacks of rice and pulses, open at the top. */
function sacks(p: Place, count: number): void {
  const { many, put, block } = p;
  const fill = ['#f4ecd6', '#d98a3a', '#e8c25a', '#8a9a4a'];
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.85;
    put(rbox(0.72, 0.75, 0.7, 0.22), i % 2 ? '#d9c79a' : '#cdb884', x, 0.36, 0, { of: 'earth' });
    put(ball(0.29, 10, 6), fill[i % 4], x, 0.72, 0, { sy: 0.45, small: true });
  }
  many('basket', (count * 0.85) / 2 + 0.15, 0, 0.3, { color: '#2f8f5b' });
  block(0, 0, count * 0.85, 0.75);
}

/** The arch over the way in, and its flags. */
function gate(p: Place): void {
  const { put, block } = p;
  for (const x of [-2.1, 2.1]) {
    put(box(0.36, 4.2, 0.36), '#c9573f', x, 2.1, 0, { of: 'plaster' });
    put(box(0.5, 0.5, 0.5), '#ecdcbb', x, 0.25, 0, { of: 'concrete', view: false });
    block(x, 0, 0.5, 0.5, { as: 'wall' });
  }
  put(box(4.9, 1.0, 0.14), '#3b3947', 0, 4.1, 0);
  for (const turn of [0, Math.PI])
    p.at(0, 4.1, 0, turn).sign({ words: 'বাজার', bg: '#b5402f', b: '#35c4c9' }, 0, 0, 0.09, 4.7, 0.92);
}

const shop = (
  words: string,
  bg: string,
  fields: Partial<ShopFront> & { note?: string; edge?: string } = {},
): ShopFront => {
  const { note, edge, ...front } = fields;
  const sign: SignLook = { kind: 'board', words, bg, ...(note && { note }), ...(edge && { edge }) };
  return { sign, open: 'open', ...front };
};

/** The market: rows of stalls with aisles between them, and small shops behind. */
export function buildMarket(s: StreetBuilder): void {
  const { hide, many } = s;
  gate(s.at(29, 0, 10.35));

  // Stalls face the main street, so that their goods are seen.
  const north = Math.PI;
  const stalls: [number, number, number, Stall][] = [
    [12, 12.6, 0, { awning: '#ff8a1f', heaps: [TOMATO, LIME, GREENS], words: 'তাজা সবজি', price: 'টমেটো ৮০|লেবু ১০' }],
    [
      18.4,
      12.6,
      0,
      { awning: '#1f9a9a', heaps: [MANGO, ORANGE, BANANA], words: 'আম (সিজন শেষ)', price: 'আম ১২০|দেখা ফ্রি' },
    ],
    [24.8, 12.6, 0, { awning: '#d6336c', heaps: [FISH, FISH, FISH], words: 'মাছ কথা বলে', price: 'ইলিশ: জিজ্ঞাসা নয়' }],
    [15.2, 16.2, 0, { awning: '#4f7cac', heaps: [AUBERGINE, GOURD, TOMATO] }],
    [21.6, 16.2, 0, { awning: '#e0a93b', heaps: [ONION, POTATO, ONION], words: 'পেঁয়াজ: কিস্তিতে' }],
    [12, 20.8, north, { awning: '#7b3fa0', heaps: [GREENS, GOURD, GREENS], words: 'শাক-সবজি' }],
    [18.4, 20.8, 0, { awning: '#e2283c', heaps: [ORANGE, LIME, MANGO], words: 'ফলের দোকান', price: 'কমলা ২০০' }],
    [24.8, 20.8, north, { awning: '#2f8f5b', heaps: [BANANA, MANGO, BANANA], words: 'কলা: এক ডজনে দশটা' }],
    [31.2, 20.8, 0, { awning: '#ff8a1f', heaps: [POTATO, AUBERGINE, LIME] }],
    [21.6, 25, north, { awning: '#1f9a9a', heaps: [FISH, FISH, FISH], words: 'নদীর মাছ (পুকুরের)' }],
    [28, 25, north, { awning: '#d6336c', heaps: [TOMATO, ONION, GREENS] }],
  ];
  for (const [x, z, ry, what] of stalls) stall(s.at(x, 0, z, ry), what);
  hide(10, 11.3, -0.9, 0);
  hide(15.2, 14.2, 0, -1.2);
  hide(21.6, 14.2, 0, -1.2);
  hide(27.3, 13.2, 0.8, -0.4);
  hide(15.2, 11.4, 0, -0.9);
  hide(12, 22.6, -1.7, 0);
  hide(24.8, 18.9, 1.8, 0);
  hide(31.2, 22.6, 1.8, 0);
  hide(28, 26.9, -1.8, 0);

  // Vendors without a stall: an umbrella, mats and baskets.
  const coconuts = s.at(14.6, 0, 25);
  flatVan(coconuts);
  for (let i = 0; i < 22; i++)
    coconuts.many(
      'fruit',
      -1.3 + (i % 6) * 0.28 + (i > 11 ? 0.14 : 0),
      1.18 + Math.floor(i / 12) * 0.24,
      ((Math.floor(i / 6) % 2) - 0.5) * 0.5,
      { size: [1.25, 1.5, 1.25], color: i % 3 ? '#6fa844' : '#86bd52' },
    );
  coconuts.sign({ kind: 'board', words: 'ডাব', note: 'ভিতরে পানি আছে', bg: '#1b7f4d' }, -0.6, 0.8, 0.68, 1.4, 0.36);
  umbrella(coconuts.at(-1.75, 0, -0.55), ['#e2283c', '#fff3d6']);

  const spices = s.at(34.6, 0, 18.3);
  umbrella(spices.at(0, 0, -0.6), ['#1f9a9a', '#ffd23c'], 2.4);
  for (let i = 0; i < 6; i++) {
    const [x, z] = [-0.7 + (i % 3) * 0.7, 0.1 + Math.floor(i / 3) * 0.65];
    spices.many('basket', x, 0, z, { color: '#c9a56a' });
    spices.put(ball(0.27, 9, 6), ['#d9480f', '#ffc233', '#8a3b1e', '#e2283c', '#7a8f3a', '#e8b15a'][i], x, 0.2, z, {
      sy: 0.6,
      small: true,
    });
  }
  spices.many('stool', 0.75, 0, -0.55, { color: '#4f7cac' });
  // The baskets, close enough together to be one thing.
  spices.block(0, 0.42, 2.1, 1.3, { as: 'stall', top: 0.36 });

  sacks(s.at(35.6, 0, 22.3, -Math.PI / 2), 3);
  sacks(s.at(34.2, 0, 27.9, Math.PI), 4);
  rubbish(s.at(37.1, 0, 13));
  for (const [x, z, c] of [
    [9.9, 24.6, '#e2283c'],
    [9.9, 25.3, '#2f8f5b'],
  ] as const) {
    many('crate', x, 0, z, { ry: Math.PI / 2, color: c });
    many('crate', x, 0.42, z, { ry: Math.PI / 2, color: c });
  }

  // The shops at the back, under one roof each, look out over the stalls.
  const back = (
    x: number,
    w: number,
    wall: string,
    trim: string,
    shops: ShopFront[],
    roof: ('tank' | 'laundry' | 'shed' | 'rods' | 'dish')[],
  ) => building(s.at(x, 0, 30.4, Math.PI), { w, d: 5, floors: 0, wall, trim, bays: [], shops, roof });
  const food = ['#e2283c', '#ffd23c', '#35c4c9', '#ff8a1f', '#fff3d6', '#8a5a2b'];
  back(
    14.2,
    9.2,
    '#d9b98a',
    '#b5573f',
    [
      shop('মুদি দোকান', '#b5402f', { note: 'রহমত জেনারেল স্টোর', awning: '#e2283c', goods: food }),
      shop('হাঁড়ি-পাতিল', '#5a3f8f', { goods: ['#c3ccd6', '#aeb9c6', '#e9edf2', '#d9a441'], awning: '#7b3fa0' }),
      shop('চাল-ডাল', '#1b7f4d', { goods: ['#d9c79a', '#e8c25a', '#f4ecd6'], open: 'half' }),
    ],
    ['tank', 'laundry'],
  );
  back(
    24,
    9.6,
    '#8fb8b0',
    '#e9dfc9',
    [
      shop('শাড়ি বিতান', '#a83262', {
        note: 'রং যায় না, দাম যায়',
        goods: ['#ff5a8a', '#7b3fa0', '#ffd23c', '#35c4c9', '#e2283c'],
        awning: '#1f9a9a',
      }),
      shop('জুতা ঘর', '#26547c', { goods: ['#5a3a2a', '#26242d', '#a5642a', '#e2283c'] }),
      shop('খেলনা', '#d9480f', { goods: ['#ff5a8a', '#35c4c9', '#ffd23c', '#7be08a'], awning: '#ff8a1f' }),
    ],
    ['rods', 'dish', 'tank'],
  );
  back(
    33.6,
    8.8,
    '#d58f7c',
    '#ecdcbb',
    [
      shop('মিষ্টি মুখ', '#8f1f4d', {
        note: 'ডায়াবেটিস কর্নার নাই',
        goods: ['#fff3d6', '#ffb52e', '#c98a4b', '#ffffff'],
        awning: '#d6336c',
      }),
      shop('কসাইখানা বন্ধ', '#5d6b74', { open: 'shut', shutter: '#a85a4a' }),
    ],
    ['shed', 'tank'],
  );
}
