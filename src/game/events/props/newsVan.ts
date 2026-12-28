import { ball, Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The news van, which drives toward +x, and its papers. */
export function addNewsVanProps({ make, solid, joint, face, once }: PropKit): void {
  make('van', 1, (u, g) => {
    // drives toward +x
    const p = new Parts()
      .add(rbox(3.7, 1.3, 1.6, 0.25), '#fffaf0', -0.1, 1.05, 0)
      .add(rbox(1.1, 0.75, 1.5, 0.2), '#e2283c', 1.55, 0.85, 0)
      .add(rbox(0.9, 0.55, 1.4, 0.1), '#27435f', 1.25, 1.4, 0)
      .add(rbox(3.75, 0.3, 1.66, 0.06), '#e2283c', -0.1, 0.62, 0)
      .add(tube(0.06, 0.08, 0.6, 8), '#8b8fa0', -0.7, 1.95, 0)
      .add(ball(0.16), '#fff2b0', 2.08, 0.8, 0.5)
      .add(ball(0.16), '#fff2b0', 2.08, 0.8, -0.5);
    for (const x of [-1.2, 1.2])
      for (const z of [-0.72, 0.72]) p.add(tube(0.38, 0.38, 0.26, 14), '#22212b', x, 0.38, z, { rx: Math.PI / 2 });
    solid(p, g);
    u.dish = joint(g, -0.7, 2.25, 0);
    solid(
      new Parts()
        .add(ball(0.62, 14, 8), '#c9d3de', 0, 0.2, 0, { sz: 0.35, rx: -0.6 })
        .add(tube(0.03, 0.03, 0.6, 6), '#5c606e', 0, 0.35, 0.3, { rx: 1.0 })
        .add(ball(0.09), '#e2283c', 0, 0.5, 0.52),
      u.dish,
    );
    for (const s of [1, -1]) {
      const f = face(g, 2.5, 0.66, -0.45, 1.25, s * 0.82, { bg: '#26547c', words: 'ব্রেকিং নিউজ ২৫/৭' });
      if (s < 0) f.mesh.rotation.y = Math.PI;
    }
  });
  make('paper', 8, (_u, g) => {
    solid(
      once('paper', () => {
        const p = new Parts()
          .add(rbox(0.95, 0.08, 0.7, 0.03), '#fffaf0', 0, 0.1, 0)
          .add(rbox(0.8, 0.02, 0.12, 0.01), '#e2283c', 0, 0.15, -0.22)
          .add(rbox(0.32, 0.02, 0.3, 0.01), '#7a8194', -0.23, 0.15, 0.08);
        for (let i = 0; i < 3; i++) p.add(rbox(0.38, 0.02, 0.05, 0.01), '#4b4f5c', 0.2, 0.15, -0.02 + i * 0.11);
        return p;
      }),
      g,
    );
  });
}
