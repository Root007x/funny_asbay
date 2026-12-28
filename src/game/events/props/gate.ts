import { Parts, rbox } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The Benapole gate: its bar crosses the road from north to south. */
export function addGate({ make, solid, joint, face }: PropKit): void {
  make('gate', 1, (u, g) => {
    // the bar crosses the road from north to south
    const p = new Parts()
      .add(rbox(0.7, 1.5, 0.7, 0.12), '#0b7f86', 0, 0.75, -2.6)
      .add(rbox(0.5, 1.1, 0.5, 0.1), '#0b7f86', 0, 0.55, 2.6)
      .add(rbox(0.8, 0.2, 0.8, 0.08), '#ffd23c', 0, 1.55, -2.6);
    p.add(rbox(1.5, 2.1, 1.4, 0.12), '#fff3d6', -0.1, 1.05, -4.3)
      .add(rbox(1.8, 0.24, 1.7, 0.1), '#e2283c', -0.1, 2.2, -4.3)
      .add(rbox(0.9, 0.8, 0.06, 0.04), '#27435f', -0.1, 1.35, -3.58);
    solid(p, g);
    u.sign = face(g, 2.6, 0.66, -0.1, 2.72, -3.9, { bg: '#26547c', words: 'বেনাপোল গেট' });
    u.bar = joint(g, 0, 1.35, -2.6);
    const b = new Parts();
    for (let i = 0; i < 8; i++) b.add(rbox(0.2, 0.22, 0.68, 0.05), i % 2 ? '#fffaf0' : '#e2283c', 0, 0, 0.3 + i * 0.66);
    b.add(rbox(0.4, 0.5, 0.6, 0.1), '#2a1626', 0, 0, -0.35);
    solid(b, u.bar);
  });
}
