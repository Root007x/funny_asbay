import { Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The countdown: a clock board and its red reset button. */
export function addCountdownProps({ make, solid, joint, face }: PropKit): void {
  make('clockBoard', 1, (u, g) => {
    solid(
      new Parts()
        .add(rbox(4.2, 2.1, 0.3, 0.12), '#26547c', 0, 2.2, 0)
        .add(rbox(0.22, 1.3, 0.22, 0.05), '#8b8fa0', -1.6, 0.6, 0)
        .add(rbox(0.22, 1.3, 0.22, 0.05), '#8b8fa0', 1.6, 0.6, 0),
      g,
    );
    u.num = face(g, 3.7, 1.1, 0, 1.95, 0.17, { bg: '#1d1420', edge: '#e2283c', ink: '#ff6b5c', px: 160, size: 110 });
    face(g, 3.7, 0.46, 0, 2.85, 0.17, { bg: '#7a1f4d', words: 'আর মাত্র...' });
  });
  make('button', 1, (u, g) => {
    solid(
      new Parts()
        .add(tube(0.55, 0.7, 0.75, 16), '#ffd23c', 0, 0.38, 0)
        .add(tube(0.57, 0.57, 0.1, 16), '#2a1626', 0, 0.76, 0),
      g,
    );
    u.cap = joint(g, 0, 0.86, 0);
    solid(new Parts().add(tube(0.42, 0.44, 0.24, 16), '#e2283c', 0, 0, 0), u.cap);
    face(g, 0.9, 0.34, 0, 0.42, 0.68, { words: 'রিসেট', bg: '#e2283c', px: 64, rx: -0.2 });
  });
}
