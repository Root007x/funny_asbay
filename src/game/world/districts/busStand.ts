import { rbox, tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';
import { bus } from './bus';

/** The bus stand: three buses, a passenger shed and places to hide. */
export function buildBusStand(s: StreetBuilder): void {
  const { put, block, hide, sign } = s;
  bus(s, -27, -9.4, 8.4, '#e63950', '#0b7f86', 'উড়াল পরিবহন', 'বিরতিহীন (সব জায়গায় থামে)');
  bus(s, -20.5, -15.6, 7.8, '#2f8f5b', '#a83279', 'ঝাঁকুনি পরিবহন', 'ধাক্কা দিয়ে চালু করুন');
  bus(s, -34.6, -14.6, 7.2, '#f08c1d', '#26547c', 'ধীরে চলো', '', true);
  hide(-23.4, -11.6, 1.35, 0.1);
  hide(-31.4, -11.5, -1.0, 0);
  hide(-16.2, -17.6, 1.2, 0.3);
  hide(-24.8, -17.6, -1.2, 0.2);
  hide(-36.6, -9.8, 0.4, 1.0);
  for (const x of [-18.2, -13.8]) for (const z of [-8.4, -6.7]) put(tube(0.09, 0.09, 2.5, 8), '#e9edf2', x, 1.25, z);
  put(rbox(5.2, 0.18, 2.5, 0.08), '#ff9d2e', -16, 2.58, -7.6, { rx: 0.1 });
  put(rbox(4.8, 1.5, 0.2, 0.06), '#7ec8c9', -16, 0.85, -8.5);
  put(rbox(3.8, 0.16, 0.6, 0.06), '#a5642a', -16, 0.55, -7.9);
  sign('যাত্রী ছাউনি', -16, 2.42, -6.32, 3.6, 0.56, { bg: '#26547c' });
  block(-16, -8.35, 5, 0.9);
  hide(-14.6, -9.5, 1.5, 0.2);
  hide(-17.6, -9.6, -1.4, 0.2);
}
