import { ball, tube } from '../../characters/shapes';
import { bench, boundaryWall, posters, rubbish, trafficSign } from '../kit/furniture';
import { box, rbox, rod } from '../kit/shapes';
import { bus } from '../kit/vehicles';
import type { StreetBuilder } from '../StreetBuilder';

/** The bus stand: three buses, a passenger shed, a ticket counter and places to hide. */
export function buildBusStand(s: StreetBuilder): void {
  const { put, block, blockRound, hide, sign, many } = s;
  bus(s.at(-27, 0, -9.4), {
    ...{ len: 8.4, color: '#d9344a', roof: '#0b7f86', route: 'বাসা - জ্যাম - বাসা' },
    ...{ name: 'উড়াল পরিবহন', words: 'বিরতিহীন (সব জায়গায় থামে)' },
  });
  bus(s.at(-20.5, 0, -15.6), {
    ...{ len: 7.8, color: '#2f8f5b', roof: '#a83279', route: 'যেদিকে দুচোখ যায়' },
    ...{ name: 'ঝাঁকুনি পরিবহন', words: 'ধাক্কা দিয়ে চালু করুন' },
  });
  bus(s.at(-34.6, 0, -14.6, Math.PI / 2), {
    len: 7.2,
    color: '#f08c1d',
    roof: '#26547c',
    name: 'ধীরে চলো',
    route: 'আজ না হয় কাল',
  });
  hide(-23.4, -11.6, 1.35, 0.1);
  hide(-31.4, -11.5, -1.0, 0);
  hide(-16.2, -17.6, 1.2, 0.3);
  hide(-24.8, -17.6, -1.2, 0.2);
  hide(-36.6, -9.8, 0.4, 1.0);

  // The passenger shed.
  for (const x of [-18.2, -13.8]) for (const z of [-8.4, -6.7]) put(tube(0.08, 0.08, 2.8, 8), '#e9edf2', x, 1.4, z);
  put(box(5.3, 0.1, 2.6), '#d9762b', -16, 2.92, -7.55, { rx: 0.1, of: 'tin' });
  put(box(4.8, 1.5, 0.12), '#7ec8c9', -16, 1.0, -8.5);
  for (const x of [-17.6, -16, -14.4]) put(box(0.07, 1.6, 0.18), '#e9edf2', x, 1.0, -8.5, { small: true });
  put(box(4.0, 0.1, 0.55), '#a5642a', -16, 0.55, -7.95, { of: 'wood' });
  for (const x of [-17.5, -14.5]) put(box(0.1, 0.52, 0.4), '#8f95a3', x, 0.27, -7.95, { small: true });
  sign({ words: 'যাত্রী ছাউনি', bg: '#26547c' }, -16, 2.62, -6.22, 3.8, 0.6);
  put(box(3.9, 0.66, 0.06), '#3b3947', -16, 2.62, -6.28, { view: false });
  posters(s.at(-17.3, 0, -8.42), 0, 1.15, [
    { words: 'হারানো বিজ্ঞপ্তি', note: 'একটি ছাতা', bg: '#fff3c9', ink: '#e2283c' },
    { words: 'কোচিং', note: 'ঘুমিয়ে শিখুন', bg: '#26547c' },
  ]);
  // Somebody has been waiting for a long time.
  put(rbox(0.7, 0.45, 0.35, 0.08), '#c8553d', -14.9, 0.83, -7.95, { small: true });
  put(rbox(0.5, 0.35, 0.3, 0.08), '#4f7cac', -14.9, 1.2, -7.95, { small: true });
  block(-16, -8.5, 5, 0.3, { as: 'wall' });
  block(-16, -7.95, 4, 0.55, { top: 0.6 });
  for (const x of [-18.2, -13.8]) blockRound(x, -6.7, 0.12, { as: 'pole' });
  hide(-14.6, -9.5, 1.5, 0.2);
  hide(-17.6, -9.6, -1.4, 0.2);

  // The name over the way in.
  for (const x of [-37, -32.6]) {
    put(tube(0.1, 0.13, 4.6, 8), '#5d6b74', x, 2.3, -7);
    blockRound(x, -7, 0.16, { as: 'pole' });
  }
  put(box(4.8, 1.05, 0.12), '#3b3947', -34.8, 4.2, -7, { view: false });
  for (const turn of [0, Math.PI])
    s.at(-34.8, 4.2, -7, turn).sign(
      { kind: 'board', words: 'বাস স্ট্যান্ড', note: 'সময়মতো আসুন, বাস আসবে না', bg: '#1b6e4a', edge: '#e2283c' },
      0,
      0,
      0.08,
      4.6,
      0.94,
    );

  // The ticket counter.
  const counter = s.at(-28.4, 0, -15.6);
  put(box(2.4, 2.5, 1.8), '#e8c25a', -28.4, 1.25, -16.5, { of: 'wood' });
  put(box(2.8, 0.1, 2.4), '#4f7cac', -28.4, 2.62, -16.3, { of: 'tin', rx: 0.08, view: false });
  counter.put(box(1.5, 0.8, 0.06), '#2c2a33', 0, 1.55, 0.02, { view: false });
  counter.put(box(1.9, 0.08, 0.45), '#8a5a2b', 0, 1.1, 0.2, { small: true });
  for (let i = 0; i < 7; i++)
    rod(counter.put, [-0.66 + i * 0.22, 1.16, 0.08], [-0.66 + i * 0.22, 1.95, 0.08], 0.015, '#e9edf2', {
      small: true,
      sides: 4,
    });
  counter.sign({ kind: 'board', words: 'টিকিট কাউন্টার', bg: '#a83279' }, 0, 2.22, 0.06, 2.2, 0.42);
  counter.sign({ kind: 'menu', words: 'ভাড়া', note: 'বসে ২০|দাঁড়িয়ে ২০|ঝুলে ২৫' }, 0.8, 0.6, 0.05, 0.6, 0.8);
  block(-28.4, -16.5, 2.4, 1.8, { as: 'stall' });
  hide(-28.4, -18.3, -1.3, 0.3);

  // The wall to the residential street, painted by the pupils of the art school.
  const mural = s.at(-31.3, 0, -19.9);
  boundaryWall(mural, 4.2, { h: 2 });
  const long = s.at(-18.6, 0, -19.9);
  boundaryWall(long, 8, { h: 2 });
  for (const turn of [0, Math.PI]) {
    long.at(0, 0, 0, turn).sign({ kind: 'river', pixels: 200 }, 0, 1.02, 0.165, 5.2, 1.6);
    mural
      .at(0, 0, 0, turn)
      .sign(
        { kind: 'wall', words: 'এখানে পোস্টার লাগাবেন না', note: 'লাগালে সোজা করে লাগাবেন' },
        0,
        1.05,
        0.165,
        3.4,
        1.1,
      );
  }
  posters(s.at(-22.1, 0, -19.73), 0, 1.0, [{ words: 'সার্কাস', note: 'হাতি অসুস্থ', bg: '#7b3fa0' }]);

  // Spare tyres, an oil drum and the mechanic's corner.
  for (let i = 0; i < 4; i++)
    put(
      tube(0.5, 0.5, 0.3, 16),
      i % 2 ? '#2d2b35' : '#26242d',
      -30.6 + (i === 3 ? 1.1 : 0),
      0.16 + (i % 3) * 0.3,
      -7.2,
    );
  block(-30.2, -7.2, 2.1, 1.0);
  put(tube(0.36, 0.36, 1.0, 14), '#26547c', -25.4, 0.5, -13.2);
  put(tube(0.38, 0.38, 0.05, 14), '#e9edf2', -25.4, 0.7, -13.2, { small: true });
  blockRound(-25.4, -13.2, 0.38);
  put(ball(0.16, 8, 6), '#e2283c', -25.4, 1.08, -13.2, { sy: 0.7, small: true });
  rubbish(s.at(-37, 0, -18.6));
  bench(s.at(-25, 0, -6.6));
  trafficSign(s.at(-31.7, 0, -6.5), 'round', 'বাস', 'বাস থামিবে');
  many('crow', -20.5, 3.6, -15.2, { ry: 2 });
}
