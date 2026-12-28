import { ball, Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The gatekeeper: a door without walls and three answer pads. */
export function addGatekeeperProps({ make, solid, joint, face, once }: PropKit): void {
  make('door', 1, (u, g) => {
    solid(
      new Parts()
        .add(rbox(0.5, 3.6, 0.7, 0.1), '#c9573f', -1.35, 1.8, 0)
        .add(rbox(0.5, 3.6, 0.7, 0.1), '#c9573f', 1.35, 1.8, 0)
        .add(rbox(3.6, 0.5, 0.9, 0.12), '#ffd23c', 0, 3.75, 0)
        .add(ball(0.24), '#ffd23c', -1.5, 4.2, 0)
        .add(ball(0.24), '#ffd23c', 1.5, 4.2, 0)
        .add(rbox(3.6, 0.14, 1.2, 0.05), '#8b8fa0', 0, 0.07, 0),
      g,
    );
    face(g, 3, 0.46, 0, 3.75, 0.47, { bg: '#7a1f4d', words: 'প্রবেশ নিষেধ (আসেন)' });
    u.leaf = joint(g, -1.1, 0.1, 0.05);
    solid(
      new Parts()
        .add(rbox(2.2, 3.3, 0.18, 0.06), '#0b7f86', 1.1, 1.7, 0)
        .add(rbox(1.5, 1.1, 0.24, 0.05), '#0f9aa2', 1.1, 2.45, 0)
        .add(rbox(1.5, 1.1, 0.24, 0.05), '#0f9aa2', 1.1, 1.0, 0)
        .add(ball(0.13), '#ffd23c', 1.95, 1.7, 0.14),
      u.leaf,
    );
  });
  make('pad', 3, (u, g, i) => {
    solid(
      once('pad' + i, () =>
        new Parts()
          .add(tube(1.15, 1.2, 0.08, 24), ['#ff9d2e', '#35c4c9', '#ff5a8a'][i], 0, 0.06, 0)
          .add(tube(0.95, 0.95, 0.09, 24), '#fff6df', 0, 0.065, 0)
          .add(tube(0.05, 0.05, 1.3, 6), '#7d4a1e', 0, 0.65, -1.15)
          .add(rbox(1.9, 0.75, 0.1, 0.04), '#7d4a1e', 0, 1.5, -1.17),
      ),
      g,
      false,
    );
    u.word = face(g, 1.8, 0.66, 0, 1.5, -1.11, { bg: '#26547c', px: 96, size: 56 });
  });
}
