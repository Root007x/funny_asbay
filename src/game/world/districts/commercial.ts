import { ball } from '../../characters/shapes';
import { blockSlits, building, type BuildingPlan, type ShopFront } from '../kit/building';
import {
  bench,
  dustbin,
  electricPole,
  flowerBed,
  guardRail,
  lamp,
  posters,
  trafficSign,
  tree,
  wires,
} from '../kit/furniture';
import { box, rbox, rod } from '../kit/shapes';
import { cng, motorcycle, rickshaw, van } from '../kit/vehicles';
import type { SignLook } from '../signPainter';
import type { Place, StreetBuilder } from '../StreetBuilder';

/** The fronts of the office blocks. They stand back from the pavement, so the camera has room behind the player. */
const FRONTS = 36;

const shop = (words: string, bg: string, fields: Partial<ShopFront> = {}, note?: string): ShopFront => ({
  sign: { kind: 'board', words, bg, ...(note && { note }) },
  open: 'open',
  ...fields,
});

const BLOCKS: readonly (readonly [x: number, plan: BuildingPlan])[] = [
  [
    -34,
    {
      ...{ w: 9.6, d: 8, floors: 4, wall: '#d6c4a6', trim: '#a8503a', bays: ['WwW', 'wWw'], roof: ['tanks', 'stairs'] },
      shops: [
        shop('নবীন প্লাজা', '#8f1f4d', { goods: ['#ff5a8a', '#ffd23c', '#7b3fa0'] }),
        shop('ফটোকপি', '#26547c', { open: 'half' }, 'আসলের চেয়ে ভালো'),
        shop('চশমা ঘর', '#1b7f4d', {}, 'দেখে কিনুন'),
      ],
    },
  ],
  [
    -23.4,
    {
      ...{
        w: 10.4,
        d: 9,
        floors: 6,
        wall: '#8aa6b8',
        trim: '#eef0ec',
        of: 'concrete',
        bays: ['WWWW'],
        roof: ['tanks', 'dish'],
      },
      shops: [
        shop('সবুর ব্যাংক', '#1b5e8a', { open: 'shut', shutter: '#b9c4cc' }, 'লাইনে দাঁড়ান'),
        shop('এটিএম বুথ', '#1b5e8a', { goods: ['#cfe8f2', '#8fc3da'] }, 'টাকা নাই'),
      ],
      banner: {
        look: { kind: 'board', words: 'সবুর ব্যাংক', note: 'সবুরে সুদ ফলে', bg: '#1b5e8a', pixels: 200 },
        w: 7.2,
        h: 1.9,
        on: 'roof',
      },
    },
  ],
  [
    -12.8,
    {
      ...{
        w: 9.6,
        d: 8,
        floors: 5,
        wall: '#d9a07a',
        trim: '#f0e3cc',
        bays: ['wbw', 'WwW'],
        railing: '#5d6b74',
        roof: ['rods', 'shed', 'tank'],
      },
      shops: [
        shop('বইয়ের জগৎ', '#5a3f8f', { goods: ['#e2283c', '#26547c', '#2f8f5b', '#ffd23c', '#a5642a'] }, 'গাইডসহ'),
        shop('কম্পিউটার ট্রেনিং', '#0f5c8a', { open: 'half' }, 'মাউস নিজের'),
        shop('স্টুডিও ছবি', '#d6336c', { open: 'shut', shutter: '#7f94a8' }),
      ],
      banner: {
        look: {
          kind: 'board',
          words: 'পাশ কোচিং সেন্টার',
          note: 'পাশ না করলে টাকা ফেরত (না)',
          bg: '#b5402f',
          pixels: 200,
        },
        w: 6.6,
        h: 1.6,
        on: 'wall',
      },
    },
  ],
  [
    -2.6,
    {
      ...{
        w: 9.4,
        d: 8,
        floors: 3,
        wall: '#b7c79a',
        trim: '#8a5a3a',
        bays: ['bWb'],
        railing: 'wall',
        roof: ['garden', 'tanks'],
      },
      shops: [
        shop(
          'হঠাৎ বিরিয়ানি',
          '#b5232f',
          { awning: '#e2283c', goods: ['#ffb52e', '#e2283c', '#fff3d6'] },
          'শেষ হয়ে যায় হঠাৎ',
        ),
        shop('মায়ের দোয়া ফার্মেসি', '#1b7f4d', { goods: ['#ffffff', '#cfe8f2', '#e2283c'] }),
      ],
    },
  ],
  [
    6.2,
    {
      ...{
        w: 6.6,
        d: 8,
        floors: 4,
        wall: '#c79aa8',
        trim: '#f2e6e6',
        bays: ['wW', 'gw'],
        railing: '#8f2f4d',
        sides: 'l',
        roof: ['stairs', 'laundry'],
      },
      shops: [shop('দাঁতের ডাক্তার', '#26547c', { open: 'half' }, 'হাসি ফেরত দিন')],
    },
  ],
];

interface Kiosk {
  w: number;
  color: string;
  look: SignLook;
  goods: readonly string[];
}

/** A low shop of tin on a brick step, open to +z. Low enough for the camera of the main street to look over it. */
function kiosk(p: Place, { w, color, look, goods }: Kiosk): void {
  const { put, many, sign, rand } = p;
  const small = { small: true } as const;
  const soft = { view: false } as const;
  put(box(w, 0.2, 2.3), '#b5573f', 0, 0.1, -1.1, { of: 'brick', view: false });
  put(box(w, 2.0, 1.6), color, 0, 1.2, -1.4, { of: 'tin' });
  put(box(w - 0.4, 1.1, 0.05), '#2c2a33', 0, 1.6, -0.58, soft);
  put(box(w - 0.2, 0.9, 0.55), '#96602f', 0, 0.62, -0.32, { of: 'wood', view: false });
  put(box(w, 0.06, 0.7), '#c98d4f', 0, 1.1, -0.3, { of: 'wood', view: false });
  put(box(w + 0.3, 0.07, 2.9), '#a8703f', 0, 2.32, -0.95, { of: 'tin', rx: 0.09, view: false });
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) rod(put, [x, 0, 0.05], [x, 2.24, 0.05], 0.045, '#8a6b3a', small);
  for (const y of [1.4, 1.78])
    for (let x = -w / 2 + 0.4; x < w / 2 - 0.3; x += 0.25)
      put(box(0.19, 0.2 + rand() * 0.14, 0.1), goods[Math.floor(rand() * goods.length)], x, y, -0.52, small);
  for (let x = -w / 2 + 0.4; x < w / 2 - 0.2; x += 0.45)
    many('packets', x, 2.16, 0.02, { size: 0.7, color: goods[Math.floor(rand() * goods.length)] });
  for (let i = 0; i < 3; i++) many('jar', -w * 0.3 + i * 0.34, 1.13, -0.25, { size: 0.9, color: '#e8b15a' });
  put(box(w - 0.4, 0.56, 0.05), '#3b3947', 0, 2.44, 0.52, soft);
  sign(look, 0, 2.44, 0.56, w - 0.5, 0.52);
}

/** The commercial street: small kiosks on one side, office blocks with shops on the other. */
export function buildCommercial(s: StreetBuilder): void {
  const { block, hide, many, put } = s;
  for (const [x, plan] of BLOCKS) building(s.at(x, 0, FRONTS, Math.PI), plan);
  blockSlits(s.at(-17.2, 0, FRONTS, Math.PI), 53.6);

  const things = ['#e2283c', '#ffd23c', '#35c4c9', '#7b3fa0', '#fff3d6', '#2f8f5b'];
  const row = (x: number, kiosks: Kiosk[]) => {
    const total = kiosks.reduce((sum, k) => sum + k.w, 0);
    let at = x - total / 2;
    for (const k of kiosks) {
      kiosk(s.at(at + k.w / 2, 0, 19.7), k);
      at += k.w;
    }
    // Their backs are what the main street sees.
    const back = s.at(x, 0, 17.48, Math.PI);
    posters(back, -total / 2 + 0.9, 1.35, [
      { words: 'মেলা', note: 'আসছে বছর', bg: '#d6336c' },
      { words: 'গান', note: 'মাইক টেস্ট ১-২-৩', bg: '#26547c' },
    ]);
    block(x, 18.6, total, 2.3, { as: 'stall' });
    hide(x - total / 2 + 0.6, 16.9, -1.3, 0);
    hide(x + total / 2 + 0.6, 18.4, 0, 1.6);
  };
  row(-32.4, [
    {
      w: 3.2,
      color: '#5f9ea0',
      look: { kind: 'board', words: 'রিচার্জ', note: 'ব্যালেন্স শেষ? আমারও', bg: '#d6336c' },
      goods: things,
    },
    {
      w: 3.2,
      color: '#c9a24a',
      look: { kind: 'board', words: 'চাবি বানাই', note: 'তালা আপনার', bg: '#26547c' },
      goods: ['#d9a441', '#c3ccd6', '#8f95a3'],
    },
  ]);
  row(-21.4, [
    {
      w: 3.4,
      color: '#a85a4a',
      look: { words: 'পান সুপারি', bg: '#1b7f4d' },
      goods: ['#6fa844', '#2f8f5b', '#ffd23c', '#e2283c'],
    },
    {
      w: 3,
      color: '#4f7cac',
      look: { kind: 'board', words: 'পত্রিকা', note: 'গতকালের খবর আজ', bg: '#3b3947' },
      goods: ['#f4f1e6', '#e6dcc4', '#ffffff', '#cfd5dc'],
    },
  ]);
  row(-9.6, [
    {
      w: 4.4,
      color: '#7fa05a',
      look: { words: 'ফুলের দোকান', bg: '#8f1f4d' },
      goods: ['#ff5a8a', '#e2283c', '#fffaf0', '#ffd23c'],
    },
  ]);
  for (let i = 0; i < 10; i++)
    many('flower', -11.4 + i * 0.4, 1.1, 19.55, {
      size: 0.9,
      color: ['#e2283c', '#ffd23c', '#ff5a8a', '#fffaf0'][i % 4],
    });

  // Parked along the kerb, with gaps wide enough to run through.
  van(s.at(-28.6, 0, 22), {
    cab: '#2f6fb0',
    cargo: '#eef0ec',
    words: { kind: 'board', words: 'ঝটপট ডেলিভারি', note: 'পৌঁছালে জানাবেন', bg: '#d9480f' },
  });
  hide(-25.8, 21.8, 0.6, 0.9);
  cng(s.at(-15.4, 0, 22.1, Math.PI), { words: 'ভাড়া দ্বিগুণ' });
  hide(-13.4, 21.8, 0.3, 1.1);
  rickshaw(s.at(1.8, 0, 25.4), { hood: '#ff8a1f', seat: '#7b3fa0', body: '#0b7f86' });
  hide(4.2, 26, 0.8, -0.8);
  motorcycle(s.at(-35.6, 0, 25.4, 0.05), { color: '#26242d' });

  // The forecourt behind the railing belongs to those who came by motorcycle.
  for (const [x, len] of [
    [-34, 7],
    [-23.4, 7.6],
    [-12.8, 7],
    [-2.6, 7],
  ])
    guardRail(s.at(x, 0, 29.9), len, '#e9edf2', '#26547c');
  [-37, -35.6, -34.2, -16.6, -15.2, -5.4, -4].forEach((x, i) =>
    motorcycle(s.at(x, 0, 32, Math.PI / 2 + 0.15), { color: ['#c4202f', '#26547c', '#26242d', '#2f8f5b'][i % 4] }),
  );
  van(s.at(-23, 0, 32.2, Math.PI), {
    cab: '#e0a93b',
    cargo: '#3f8f6a',
    words: { words: 'হাওয়াই মিঠাই', bg: '#d6336c' },
  });
  cng(s.at(-10.6, 0, 32), { words: 'পিছনে আসুন' });
  for (const x of [-29, -18.4, -8, 2.4]) flowerBed(s.at(x, 0, 30.4), 1.8, 0.7);
  tree(s.at(-28.8, 0, 32.4), 'palm');
  tree(s.at(1.9, 0, 32.6), 'palm', 0.9);

  const poles = [-38.4, -18.2, 1.8];
  poles.forEach((x, i) => {
    electricPole(s.at(x, 0, 29.2), { height: 8.2, transformer: i === 1 });
    if (i) wires(s, [poles[i - 1], 29.2], [x, 29.2], 8.2);
  });
  for (const x of [-27.4, -7.6]) lamp(s.at(x, 0, 28.8, Math.PI), 5.6);
  trafficSign(s.at(-24.2, 0, 27, Math.PI), 'round', 'P', 'পার্কিং নিষেধ');
  dustbin(s.at(-21, 0, 28.6, Math.PI));
  bench(s.at(-31.4, 0, 28.5, Math.PI));
  bench(s.at(-12.4, 0, 28.5, Math.PI));

  // A cobbler's place under an umbrella-sized shadow: a box, a stool, one shoe.
  many('stool', -5.6, 0, 28.4, { color: '#8a5a2b', size: 0.8 });
  put(box(0.7, 0.4, 0.45), '#7d4a1e', -4.8, 0.2, 28.4, { of: 'wood', small: true });
  block(-4.8, 28.4, 0.7, 0.45, { top: 0.4 });
  put(rbox(0.36, 0.14, 0.16, 0.06), '#26242d', -4.8, 0.47, 28.4, { small: true });
  put(ball(0.07, 7, 5), '#a5642a', -4.55, 0.45, 28.5, { small: true });
}
