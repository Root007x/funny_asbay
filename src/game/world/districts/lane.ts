import { building, laundry } from '../kit/building';
import { cat, posters, rubbish } from '../kit/furniture';
import { box } from '../kit/shapes';
import { bicycle } from '../kit/vehicles';
import type { StreetBuilder } from '../StreetBuilder';

/** Three low houses with shops, and the narrow lane between them with its washing and its bills. */
export function buildLane(s: StreetBuilder): void {
  const { put, hide, many, block } = s;
  building(s.at(-5.5, 0, -13.4), {
    ...{ w: 9, d: 5.6, floors: 0, wall: '#e6bd7a', trim: '#b5573f', bays: [], sides: 'lrb' },
    shops: [
      {
        sign: { words: 'বাকি চাহিয়া লজ্জা দিবেন না', bg: '#b5402f' },
        ...{ open: 'open', shutter: '#7f8f9a', goods: ['#e2283c', '#ffd23c', '#35c4c9', '#fff3d6', '#8a5a2b'] },
      },
      {
        sign: { kind: 'board', words: 'ঘড়ি মেরামত', note: 'সময় ঠিক করা হয় না', bg: '#26547c' },
        open: 'shut',
        shutter: '#6f94a8',
      },
    ],
    roof: ['tank', 'laundry', 'dish'],
  });
  building(s.at(7.4, 0, -8.8), {
    ...{ w: 7, d: 10.4, floors: 0, wall: '#7fb9aa', trim: '#e9dfc9', bays: [], sides: 'lrb' },
    shops: [
      {
        sign: { kind: 'board', words: 'টেইলার্স: কাল আসেন', bg: '#a83262', edge: '#ffd23c' },
        ...{ open: 'half', shutter: '#9aa5ae', goods: ['#ff6fa8', '#7b3fa0', '#35c4c9', '#ffd23c'] },
      },
      {
        sign: { kind: 'board', words: 'ফার্মেসি', note: 'আরোগ্য হবেই মেডিকেল হল', bg: '#1b7f4d', edge: '#ffffff' },
        ...{ open: 'open', goods: ['#ffffff', '#cfe8f2', '#e2283c', '#8fd0b0', '#f4f1e6'] },
      },
    ],
    roof: ['rods', 'shed', 'tank'],
  });
  building(s.at(17.4, 0, -8.8), {
    ...{ w: 6.4, d: 10.4, floors: 0, wall: '#d98a78', trim: '#e9dfc9', bays: [], sides: 'lrb' },
    shops: [
      {
        sign: { kind: 'board', words: 'মোবাইল ঠিক করি', note: '(মনে হয়)', bg: '#274b9f', edge: '#ff8a1f' },
        ...{ open: 'open', awning: '#26547c', goods: ['#26242d', '#4f7cac', '#c3ccd6', '#e2283c'] },
      },
      {
        sign: { kind: 'board', words: 'সেলুন', note: 'হিরো কাট', bg: '#d6336c', edge: '#ffd23c' },
        ...{ open: 'half', shutter: '#c97f3f', goods: ['#ffffff', '#35c4c9', '#ff5a8a'] },
      },
    ],
    roof: ['stairs', 'garden', 'laundry'],
  });
  hide(3.2, -19.8, -0.9, 0.3);
  hide(11.9, -19.9, 0.8, 0.4);
  hide(13.3, -8.4, -0.4, 0.9);
  hide(-10.8, -19.6, -0.9, 0.4);
  hide(21.4, -19.8, 0.7, 0.4);
  hide(-0.2, -19.9, 0.9, 0.3);

  // Washing over the lane, high enough to run under.
  for (const [z, y] of [
    [-10.8, 3.35],
    [-13.6, 3.5],
    [-16.6, 3.35],
  ])
    laundry(s, 12.55, y, z, 3.3);
  posters(s.at(10.92, 0, -11.2, Math.PI / 2), 0, 1.5, [
    { words: 'জাদুর মলম', note: 'সব ব্যথা অন্য জায়গায়', bg: '#7b3fa0' },
    { words: 'সিনেমা', note: 'প্রেমের জ্যাম', bg: '#e2283c' },
    { words: 'বাসা ভাড়া', note: 'ব্যাচেলর না', bg: '#0b7f86' },
  ]);
  posters(s.at(14.18, 0, -15.6, -Math.PI / 2), 0, 1.45, [
    { words: 'টিউটর চাই', note: 'বেতন: দোয়া', bg: '#26547c' },
    { words: 'লটারি', note: 'ড্র হয়ে গেছে', bg: '#d9480f' },
  ]);
  s.at(3.88, 0, -14.4, -Math.PI / 2).sign(
    { kind: 'wall', words: 'দেয়াল ঘেঁষে দাঁড়াবেন না', bg: '#cfe0d6' },
    0,
    1.5,
    0.02,
    3.6,
    0.8,
  );

  // Pots, stairs, a bicycle: the lane belongs to those who live there.
  for (const z of [-12.4, -13, -17.3]) many('pottedPlant', 3.6, 0, z, { ry: z });
  put(box(0.5, 0.3, 1.1), '#c9beab', 14.05, 0.15, -11.4, { of: 'concrete', small: true });
  block(14.05, -11.4, 0.5, 1.1, { top: 0.3 });
  bicycle(s.at(-0.62, 0, -15.6, Math.PI / 2));
  cat(s.at(8.6, 4.3, -8.8, 0.4));
  rubbish(s.at(-12.2, 0, -17.6, Math.PI / 2));
}
