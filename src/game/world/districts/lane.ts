import { rbox, tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** Houses, the narrow lane, washing lines and posters. */
export function buildLane(s: StreetBuilder): void {
  const { put, block, hide, sign } = s;
  function house(x: number, z: number, w: number, d: number, col: string, trim: string, words: string) {
    const h = 2.7;
    put(rbox(w, h, d, 0.08), col, x, h / 2, z);
    put(rbox(w + 0.3, 0.22, d + 0.3, 0.06), trim, x, h + 0.08, z);
    put(rbox(w - 0.3, 0.06, d - 0.3, 0.02), '#cdbfae', x, h + 0.2, z);
    put(rbox(1.0, 1.9, 0.1, 0.05), '#6b3a1c', x - w * 0.28, 0.95, z + d / 2 + 0.02);
    put(rbox(1.1, 0.9, 0.1, 0.04), '#3a5470', x + w * 0.25, 1.5, z + d / 2 + 0.02);
    for (let i = 0; i < 4; i++)
      put(rbox(0.05, 0.9, 0.05, 0.02), '#f1e7d0', x + w * 0.25 - 0.4 + i * 0.27, 1.5, z + d / 2 + 0.09);
    put(tube(0.62, 0.62, 1.1, 14), '#23232e', x + w * 0.2, h + 0.75, z - d * 0.15);
    put(tube(0.3, 0.62, 0.2, 14), '#2e2e3b', x + w * 0.2, h + 1.4, z - d * 0.15);
    if (words) sign(words, x, h - 0.12, z + d / 2 + 0.2, w * 0.75, 0.62, { bg: trim, rx: -0.1 });
    block(x, z, w, d);
  }
  house(-5.5, -16.2, 9, 5.6, '#f1c27d', '#c0563b', 'বাকি চাহিয়া লজ্জা দিবেন না');
  house(7.4, -14, 7, 10.4, '#8ec5b6', '#b8405e', 'টেইলার্স: কাল আসেন');
  house(17.4, -14, 6.4, 10.4, '#e79a8b', '#3f6c9b', 'মোবাইল ঠিক করি (মনে হয়)');
  hide(3.2, -19.8, -0.9, 0.3);
  hide(11.9, -19.9, 0.8, 0.4);
  hide(13.3, -8.4, -0.4, 0.9);
  hide(-10.8, -19.6, -0.9, 0.4);
  hide(21.4, -19.8, 0.7, 0.4);
  hide(-0.2, -19.9, 0.9, 0.3);
  for (let i = 0; i < 2; i++) {
    // washing over the lane
    const z = -11 - i * 4;
    put(rbox(3.4, 0.03, 0.03, 0.01), '#fff8e8', 12.55, 2.6, z);
    for (let k = 0; k < 4; k++)
      put(
        rbox(0.6, 0.75 - (k % 2) * 0.2, 0.05, 0.02),
        ['#ff6fa8', '#ffd23c', '#4f7cac', '#fffaf0'][(k + i) % 4],
        11.4 + k * 0.76,
        2.22 + (k % 2) * 0.1,
        z,
      );
  }
  const poster = (x: number, z: number, a: string, words: string) =>
    sign(words, x, 1.35, z, 0.9, 1.1, { bg: a, edge: '#fff8e0', flowers: false, size: 34 });
  for (const [x, c] of [
    [5.3, '#e2283c'],
    [6.4, '#0b7f86'],
    [15.6, '#7b3fa0'],
  ] as const)
    poster(x + 1.2, -8.74, c, 'মামা ভাই');
}
