import * as THREE from 'three';
import { tube } from '../../characters/shapes';
import { barrier, dustbin, electricPole, guardRail, lamp, trafficSign, wires } from '../kit/furniture';
import { box, rbox, rod } from '../kit/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** Where the electric poles stand along the north pavement. The paper flags hang on some of them. */
export const POLES = [-37.6, -19, -9.8, 1.2, 14.6, 25.4, 36.8] as const;
export const POLE_LINE = -5.9;
/** The street lamps on the other side. */
export const LAMPS = [-34, -22.6, -12.4, -0.9, 9.4, 21, 33] as const;
export const LAMP_LINE = 9.4;

/** Everything along the main street that belongs to no shop: poles, wires, lamps, traffic signs, road blocks. */
export function buildMainStreet(s: StreetBuilder): void {
  const { put, many } = s;
  POLES.forEach((x, i) => {
    electricPole(s.at(x, 0, POLE_LINE), { transformer: i === 1 || i === 4 });
    if (i) wires(s, [POLES[i - 1], POLE_LINE], [x, POLE_LINE]);
  });
  // The lines go on to the next quarter.
  wires(s, [-60, POLE_LINE], [POLES[0], POLE_LINE]);
  wires(s, [POLES[POLES.length - 1], POLE_LINE], [60, POLE_LINE]);
  for (const x of LAMPS) lamp(s.at(x, 0, LAMP_LINE, Math.PI));
  for (const [x, y] of [
    [-28, 7.92],
    [-27.4, 7.92],
    [7.2, 7.9],
    [20.4, 7.95],
    [20.9, 7.95],
  ])
    many('crow', x, y, POLE_LINE + 0.3, { ry: x });

  // A kite that will not come down.
  const kite = new THREE.PlaneGeometry(0.75, 0.75).rotateZ(Math.PI / 4);
  put(kite, '#ff5a8a', -4.2, 7.3, POLE_LINE + 0.4, { ry: 0.3, rx: -0.3, small: true });
  put(kite.clone().rotateY(Math.PI), '#ffd23c', -4.2, 7.3, POLE_LINE + 0.38, { ry: 0.3, rx: -0.3, small: true });
  for (let i = 0; i < 5; i++)
    put(
      box(0.1, 0.12, 0.02),
      i % 2 ? '#ffd23c' : '#35c4c9',
      -4.2 + Math.sin(i) * 0.08,
      6.7 - i * 0.2,
      POLE_LINE + 0.45,
      { small: true },
    );

  trafficSign(s.at(2.4, 0, -3.7), 'warn', '!', 'জেব্রা ক্রসিং');
  trafficSign(s.at(-6.8, 0, 7.6, Math.PI), 'round', '৪০');
  trafficSign(s.at(26.6, 0, -3.7), 'warn', '!', 'সামনে ছাত্রছাত্রী');
  trafficSign(s.at(12.6, 0, 7.6, Math.PI), 'round', 'হর্ন', 'হর্ন নিষেধ');
  trafficSign(s.at(-32, 0, -3.7, -0.4), 'stop', 'থামুন');

  dustbin(s.at(-12.6, 0, -4.9));
  dustbin(s.at(23, 0, -5), '#26547c');
  dustbin(s.at(6.6, 0, 8.9, Math.PI));

  // Railings keep people from crossing where the buses turn. They end well before the corners.
  guardRail(s.at(-28.4, 0, -3.35), 4.8);
  guardRail(s.at(-28, 0, 7.3), 6.4);
  guardRail(s.at(20.6, 0, -3.35), 4.8);

  // An open manhole, marked the way it is always marked: with a branch and a red rag.
  const hole = s.at(-35.4, 0, -1.4);
  hole.put(tube(0.5, 0.5, 0.03, 16), '#191820', 0, 0.012, 0);
  rod(hole.put, [0, 0, 0], [0.25, 1.7, 0.1], 0.045, '#7a5a3f', { view: false });
  rod(hole.put, [0.15, 1.0, 0.05], [-0.3, 1.6, -0.1], 0.03, '#7a5a3f', { small: true });
  for (let i = 0; i < 7; i++)
    hole.put(
      rbox(0.26, 0.03, 0.14, 0.01),
      '#6b8f3c',
      0.1 + Math.sin(i * 2) * 0.3,
      1.35 + i * 0.07,
      0.05 + Math.cos(i * 2) * 0.25,
      { ry: i, rz: 0.4, small: true },
    );
  hole.put(box(0.34, 0.3, 0.02), '#e2283c', 0.4, 1.55, 0.12, { rz: 0.1, small: true });
  hole.blockRound(0, 0, 0.35);

  // The west end of the street is closed for works, as announced, until further notice. The east end is the border
  // (see rallies.ts), with the road beyond it left clear for who walks off along it.
  for (const side of [-1, 1]) {
    // The pavements too, up to the garden walls.
    guardRail(s.at(side * 39, 0, -4.03, Math.PI / 2), 2.2);
    guardRail(s.at(side * 39, 0, 7.55, Math.PI / 2), 1.3);
    if (side > 0) continue;
    const end = s.at(side * 39.3, 0, 2, (-side * Math.PI) / 2);
    for (const x of [-3.4, 0, 3.4]) barrier(end.at(x, 0, (x % 2) * 0.12), 3.1);
    for (const x of [-4.6, 4.6]) rod(end.put, [x, 0, -0.5], [x, 3.3, -0.5], 0.07, '#a88a4f', { view: false });
    for (const y of [2.2, 3.1]) rod(end.put, [-4.8, y, -0.5], [4.8, y, -0.5], 0.06, '#a88a4f', { view: false });
    end.sign(
      { kind: 'board', words: 'রাস্তা বন্ধ', note: 'উন্নয়নের কাজ চলিতেছে (চলবেই)', bg: '#d9480f', edge: '#2a2a33' },
      0,
      2.65,
      -0.4,
      4.6,
      0.86,
    );
    for (const x of [-2.6, 2.6]) end.put(tube(0.09, 0.09, 0.2, 8), '#ff3b2f', x, 1.15, 0, { small: true });
  }
}
