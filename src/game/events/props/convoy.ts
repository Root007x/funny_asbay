import * as THREE from 'three';
import { INK } from '../../characters/palette';
import { ball, Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The VIP convoy: three cars and five chickens. */
export function addConvoyProps({ make, solid, joint, face, once }: PropKit): void {
  make('car', 3, (u, g, i) => {
    solid(
      once('car', () => {
        const p = new Parts()
          .add(rbox(3.4, 0.72, 1.55, 0.24), '#23202e', 0, 0.68, 0)
          .add(rbox(1.8, 0.62, 1.35, 0.22), '#23202e', -0.15, 1.22, 0)
          .add(rbox(1.5, 0.4, 1.4, 0.08), '#7d9cc0', -0.15, 1.26, 0)
          .add(rbox(3.45, 0.1, 1.6, 0.04), '#c9d3de', 0, 0.55, 0)
          .add(ball(0.15), '#fff2b0', 1.68, 0.78, 0.5)
          .add(ball(0.15), '#fff2b0', 1.68, 0.78, -0.5);
        for (const x of [-1.05, 1.05])
          for (const z of [-0.7, 0.7])
            p.add(tube(0.34, 0.34, 0.24, 14), '#111018', x, 0.34, z, { rx: Math.PI / 2 }).add(
              tube(0.16, 0.16, 0.26, 10),
              '#d5d8e2',
              x,
              0.34,
              z,
              { rx: Math.PI / 2 },
            );
        return p;
      }),
      g,
    );
    u.light = joint(g, -0.15, 1.62, 0);
    solid(
      new Parts()
        .add(rbox(0.3, 0.22, 0.44, 0.08), '#e2283c', 0, 0, 0.24)
        .add(rbox(0.3, 0.22, 0.44, 0.08), '#2c63d6', 0, 0, -0.24),
      u.light,
    );
    u.flag = joint(g, 1.3, 1.0, 0.65);
    solid(
      new Parts()
        .add(tube(0.03, 0.03, 0.9, 6), '#d5d8e2', 0, 0.45, 0)
        .add(rbox(0.5, 0.3, 0.03, 0.01), ['#ff5a8a', '#ffd23c', '#35c4c9'][i], -0.26, 0.74, 0),
      u.flag,
    );
    if (i === 1) face(g, 1.2, 0.44, 0, 0.72, 0.8, { bg: '#7a1f4d', words: 'ভিআইপি' });
  });
  make('chicken', 5, (u, g) => {
    solid(
      once('chicken', () =>
        new Parts()
          .add(ball(0.36, 12, 10), '#fffaf0', 0, 0.55, 0, { sz: 1.2 })
          .add(ball(0.22, 10, 8), '#fffaf0', 0, 0.98, 0.3)
          .add(new THREE.ConeGeometry(0.08, 0.2, 6), '#ff9d2e', 0, 0.96, 0.56, { rx: Math.PI / 2 })
          .add(ball(0.09), '#e2283c', 0, 1.2, 0.3)
          .add(ball(0.08), '#e2283c', 0, 1.18, 0.18)
          .add(ball(0.07), '#e2283c', 0, 0.84, 0.48)
          .add(ball(0.05, 6, 5), INK, 0.13, 1.02, 0.45)
          .add(ball(0.05, 6, 5), INK, -0.13, 1.02, 0.45)
          .add(new THREE.ConeGeometry(0.2, 0.45, 6), '#e3d3b0', 0, 0.75, -0.45, { rx: -0.9 })
          .add(tube(0.03, 0.03, 0.3, 5), '#ff9d2e', 0.12, 0.15, 0)
          .add(tube(0.03, 0.03, 0.3, 5), '#ff9d2e', -0.12, 0.15, 0),
      ),
      g,
    );
    u.wings = [1, -1].map((s) => {
      const w = joint(g, s * 0.32, 0.65, 0);
      solid(
        once('wing' + s, () => new Parts().add(ball(0.24, 8, 6), '#f1dcb4', s * 0.14, -0.08, 0, { sx: 0.6, sz: 1.1 })),
        w,
      );
      return w;
    });
  });
}
