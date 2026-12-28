import { ball, Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The return date machine: three reels and a lever. */
export function addDateMachine({ make, solid, joint, face }: PropKit): void {
  make('dateMachine', 1, (u, g) => {
    solid(
      new Parts()
        .add(rbox(3, 2.5, 1.2, 0.25), '#d6336c', 0, 1.35, 0)
        .add(rbox(3.3, 0.3, 1.5, 0.1), '#7a1f4d', 0, 0.15, 0)
        .add(rbox(3.3, 0.36, 1.4, 0.14), '#ffd23c', 0, 2.72, 0)
        .add(rbox(2.7, 1.0, 0.1, 0.05), '#2a1626', 0, 1.55, 0.6)
        .add(ball(0.18), '#ff9d2e', -1.35, 3.0, 0)
        .add(ball(0.18), '#35c4c9', 1.35, 3.0, 0)
        .add(rbox(1.2, 0.3, 0.5, 0.1), '#2a1626', 0, 0.62, 0.6),
      g,
    );
    u.reels = [-0.86, 0, 0.86].map((x) =>
      face(g, 0.82, 0.86, x, 1.55, 0.67, { bg: '#fff6df', edge: '#ffd23c', px: 128, size: 60 }),
    );
    u.sign = face(g, 2.9, 0.62, 0, 3.12, 0.1, { bg: '#0b7f86', words: 'ফেরার তারিখ মেশিন' });
    u.lever = joint(g, 1.62, 1.4, 0);
    solid(
      new Parts().add(tube(0.07, 0.07, 1.2, 8), '#c9d3de', 0, 0.6, 0).add(ball(0.22), '#e2283c', 0, 1.25, 0),
      u.lever,
    );
  });
}
