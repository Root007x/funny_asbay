import { ball, tube } from '../../characters/shapes';
import { bench, dustbin, umbrella } from '../kit/furniture';
import { box, rbox, rod } from '../kit/shapes';
import { bicycle, bus, cng, flatVan, rickshaw } from '../kit/vehicles';
import type { Place, StreetBuilder } from '../StreetBuilder';

/** A cart of glass and tin that sells crisp shells with something hot in them. */
function snackCart(p: Place): void {
  const { put, many, sign, block } = p;
  const small = { small: true } as const;
  put(box(2.0, 0.75, 1.0), '#d9344a', 0, 0.8, 0, { of: 'tin' });
  put(box(2.1, 0.07, 1.1), '#ffd23c', 0, 1.2, 0, { view: false });
  put(box(1.0, 0.7, 0.8), '#bfe0ea', -0.4, 1.58, 0, { view: false });
  for (let i = 0; i < 16; i++)
    many('fruit', -0.72 + (i % 4) * 0.2, 1.33 + Math.floor(i / 8) * 0.2, 0.44 - Math.floor((i % 8) / 4) * 0.12, {
      size: 0.62,
      color: i % 3 ? '#e0a850' : '#cf9440',
    });
  put(tube(0.3, 0.24, 0.26, 12), '#c3ccd6', 0.6, 1.36, 0.1, small);
  put(ball(0.25, 10, 6), '#c98a3a', 0.6, 1.46, 0.1, { sy: 0.5, small: true });
  for (const x of [-0.95, 0.95])
    for (const z of [-0.45, 0.45]) rod(put, [x, 1.2, z], [x, 2.4, z], 0.03, '#e9edf2', small);
  put(box(2.4, 0.07, 1.5), '#2f8f5b', 0, 2.45, 0, { of: 'tin', view: false });
  for (const s of [-1, 1]) put(tube(0.36, 0.36, 0.08, 16), '#26242d', -0.55, 0.36, s * 0.55, { rx: Math.PI / 2 });
  put(box(0.08, 0.6, 0.08), '#8a5a2b', 0.8, 0.3, 0, small);
  sign({ words: 'চটপটি ফুচকা', bg: '#b5402f' }, 0, 2.72, 0.7, 2.3, 0.46);
  sign({ kind: 'board', words: 'ঝাল কম হবে না', bg: '#1b7f4d' }, 0, 0.8, 0.51, 1.5, 0.36);
  put(box(2.36, 0.5, 0.04), '#3b3947', 0, 2.72, 0.67, small);
  block(0, 0, 2.2, 1.2, { as: 'stall' });
}

/** The south side: the works nobody finishes, the rickshaw stand, a green three-wheeler, a bus in the way. */
export function buildSouthSide(s: StreetBuilder): void {
  const { put, block, hide, many, rand } = s;
  const small = { small: true } as const;
  // Concrete pipes for a drain, and a pile of bricks that slowly gets smaller.
  for (const [x, y, z] of [
    [-31, 0.85, 12.6],
    [-31, 0.85, 14.32],
    [-31, 2.33, 13.46],
  ]) {
    put(tube(0.85, 0.85, 4.4, 20), '#b9b4ac', x, y, z, { rz: Math.PI / 2, of: 'concrete' });
    for (const e of [-1, 1]) {
      put(tube(0.66, 0.66, 0.04, 18), '#3c3944', x + e * 2.2, y, z, { rz: Math.PI / 2, small: true });
      put(tube(0.9, 0.9, 0.24, 20), '#a9a49b', x + e * 2.05, y, z, { rz: Math.PI / 2, of: 'concrete', view: false });
    }
  }
  block(-31, 13.45, 4.5, 3.5);
  hide(-28.0, 14.6, 0.7, -0.9);
  hide(-34.0, 14.4, -0.6, -0.9);
  put(box(1.4, 0.9, 1.0), '#b5533c', -36.4, 0.45, 12.6, { of: 'brick' });
  put(box(0.9, 0.3, 0.9), '#b5533c', -36.6, 1.05, 12.6, { of: 'brick', view: false });
  block(-36.4, 12.6, 1.4, 1, { top: 1.2 });
  s.at(-31, 0, 11.6).sign(
    { kind: 'board', words: 'কাজ চলছে', note: 'শুরু: ২০০৯', bg: '#d9480f', edge: '#2a2a33' },
    0,
    1.0,
    -0.02,
    1.7,
    0.6,
    { ry: Math.PI },
  );
  put(ball(0.9, 12, 6), '#d9c08c', -25.2, 0, 14.3, { sx: 1.5, sy: 0.75, of: 'earth' });
  block(-25.2, 14.3, 2.1, 1.3);
  rod(put, [-24.5, 0, 14.1], [-24.3, 1.5, 13.8], 0.03, '#8a5a2b', small);

  // The rickshaw stand.
  rickshaw(s.at(-9, 0, 10.5), { seat: '#e2283c', hood: '#0b7f86', body: '#7b3fa0' });
  rickshaw(s.at(-4.6, 0, 12.3, Math.PI), { seat: '#ffd23c', hood: '#d6336c', body: '#26547c' });
  rickshaw(s.at(25.5, 0, -0.6, Math.PI), { seat: '#2f8f5b', hood: '#7b3fa0', body: '#e2283c', covered: false });
  hide(-10.8, 12.3, -0.8, -0.7);
  hide(-2.6, 13.9, 0.9, -0.6);
  const board = s.at(-12.2, 0, 11.4);
  rod(board.put, [0, 0, 0], [0, 2.7, 0], 0.05, '#8a5a2b');
  board.blockRound(0, 0, 0.12, { as: 'pole' });
  for (const turn of [0, Math.PI])
    board
      .at(0, 0, 0, turn)
      .sign({ kind: 'board', words: 'রিকশা স্ট্যান্ড', note: 'যাব না', bg: '#7a1f4d' }, 0, 2.35, 0.07, 1.7, 0.6);
  put(box(1.76, 0.66, 0.08), '#3b3947', -12.2, 2.35, 11.4, { view: false });

  cng(s.at(2.4, 0, 11.4));
  hide(4.6, 12.6, 0.5, -0.8);
  bus(s.at(15.5, 0, 5.1), {
    ...{ len: 7.4, color: '#3f63d8', roof: '#e8590c', route: 'গোলমালপুর - হয়তো' },
    ...{ name: 'আসি আসি পরিবহন', words: 'হর্ন বাজাবেন না, চালক ঘুমায়' },
  });
  hide(10.9, 3.4, -0.9, 0.2);
  hide(20.2, 3.5, 0.9, 0.2);

  // Sacks waiting for a lorry.
  for (const [x, z] of [
    [-17, 12.8],
    [-24.6, 11.6],
    [32.5, 12],
  ]) {
    for (let i = 0; i < 5; i++)
      put(
        rbox(1.05, 0.5, 0.75, 0.2),
        i % 2 ? '#d9c08c' : '#c7ab72',
        x + ((i % 3) - 1) * 0.95 * (i < 3 ? 1 : 0.6),
        0.27 + (i > 2 ? 0.46 : 0),
        z + (i > 2 ? 0 : 0.05),
        { of: 'earth', ry: (rand() - 0.5) * 0.15 },
      );
    block(x, z, 3, 0.9);
    hide(x + 0.8, z + 1.1, 1.3, -0.1);
  }

  // Something to eat on the way to the shops.
  snackCart(s.at(2.6, 0, 16.2, Math.PI));
  hide(2.6, 17.6, 1.6, 0);
  umbrella(s.at(5.2, 0, 17), ['#ff5a8a', '#fff3d6']);
  for (const [x, z, c] of [
    [4.6, 16.4, '#e2283c'],
    [5.8, 16.6, '#4f7cac'],
    [5.3, 17.8, '#2f8f5b'],
  ] as const)
    many('stool', x, 0, z, { color: c });
  bench(s.at(-15.6, 0, 16.6));
  dustbin(s.at(-9.6, 0, 16.4), '#2f8f5b');

  const garage = s.at(-1.2, 0, 17.4, Math.PI / 2);
  flatVan(garage);
  for (let i = 0; i < 4; i++)
    garage.put(tube(0.17, 0.17, 0.75, 10), i % 2 ? '#d9344a' : '#2f7fd0', -1.2 + i * 0.4, 1.4, (i % 2) * 0.3 - 0.15, {
      small: true,
    });
  bicycle(s.at(-3.6, 0, 9), { color: '#a83262' });
}
