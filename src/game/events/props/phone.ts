import { ball, Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The leader's phone, on two little feet. */
export function addPhone({ make, solid, face }: PropKit): void {
  make('phone', 1, (u, g) => {
    solid(
      new Parts()
        .add(rbox(1.15, 2.1, 0.34, 0.16), '#1d1a2b', 0, 1.15, 0)
        .add(tube(0.07, 0.07, 0.5, 8), '#1d1a2b', 0.4, 2.35, 0)
        .add(ball(0.1), '#e2283c', 0.4, 2.62, 0)
        .add(rbox(0.3, 0.09, 0.05, 0.03), '#8b8fa0', 0, 2.02, 0.17)
        .add(rbox(0.3, 0.2, 0.08, 0.05), '#2ecf6b', -0.3, 0.38, 0.18)
        .add(rbox(0.3, 0.2, 0.08, 0.05), '#ff4b4b', 0.3, 0.38, 0.18)
        .add(rbox(0.36, 0.22, 0.5, 0.08), '#ffd23c', -0.3, 0.05, 0.08)
        .add(rbox(0.36, 0.22, 0.5, 0.08), '#ffd23c', 0.3, 0.05, 0.08),
      g,
    );
    u.screen = face(g, 0.95, 1.2, 0, 1.24, 0.2, { bg: '#35c46b', edge: '#1d1a2b', px: 160, size: 40, words: 'নেতা' });
  });
}
