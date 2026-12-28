import { ball, rbox, tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** The market corner: canopies from above, baskets in front. */
export function buildMarket(s: StreetBuilder): void {
  const { put, block, hide, sign } = s;
  const stall = (x: number, z: number, a: string, b: string[], words = '') => {
    put(rbox(3, 0.85, 1.4, 0.08), '#a5642a', x, 0.43, z);
    for (const s of [-1, 1])
      for (const d of [-0.9, 0.9]) put(tube(0.06, 0.06, 2.1, 7), '#7d4a1e', x + s * 1.5, 1.05, z + d);
    for (let i = 0; i < 6; i++)
      put(rbox(0.58, 0.1, 2.3, 0.04), i % 2 ? '#fff3d6' : a, x - 1.45 + i * 0.58, 2.12, z, { rx: 0.18 });
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 5; k++)
        put(
          ball(0.17, 8, 6),
          b[i],
          x - 0.95 + i * 0.95 + ((k % 3) - 1) * 0.24,
          0.98 + (k > 2 ? 0.16 : 0),
          z + 0.4 + (k > 2 ? 0 : (k % 2) * 0.18),
        );
    if (words) sign(words, x, 1.86, z + 1.24, 2.6, 0.5, { bg: '#7a1f4d', flowers: false });
    block(x, z, 3.1, 1.7);
  };
  stall(12, 12.6, '#ff8a1f', ['#e2283c', '#7be08a', '#ffd23c'], 'তাজা সবজি');
  stall(18.4, 12.6, '#1f9a9a', ['#ff8a1f', '#e2283c', '#a4d65e'], 'আম (সিজন শেষ)');
  stall(24.8, 12.6, '#d6336c', ['#c9d3de', '#aeb9c6', '#c9d3de'], 'মাছ কথা বলে');
  stall(15.2, 16.2, '#4f7cac', ['#7b3fa0', '#7be08a', '#ff8a1f']);
  stall(21.6, 16.2, '#e0a93b', ['#fff3d6', '#fff3d6', '#e2283c']);
  hide(10, 11.3, -0.9, 0);
  hide(15.2, 14.2, 0, -1.2);
  hide(21.6, 14.2, 0, -1.2);
  hide(27.3, 13.2, 0.8, -0.4);
  hide(15.2, 11.4, 0, -0.9);
}
