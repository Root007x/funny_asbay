import { ball, Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** Two speech stages. */
export function addStages({ make, solid, face }: PropKit): void {
  make('stage', 2, (_u, g, i) => {
    solid(
      new Parts()
        .add(rbox(1.7, 0.6, 1.5, 0.1), ['#7b3fa0', '#1f9a9a'][i], 0, 0.3, 0)
        .add(rbox(1.8, 0.12, 1.6, 0.05), '#ffd23c', 0, 0.62, 0)
        .add(tube(0.035, 0.035, 1.5, 6), '#5c606e', 0.0, 1.35, 0.68)
        .add(ball(0.14, 10, 8), '#2a1626', 0, 2.1, 0.66),
      g,
    );
    face(g, 1.5, 0.4, 0, 0.3, 0.77, { bg: '#7a1f4d', words: ['বক্তা ১', 'বক্তা ২'][i], px: 64 });
  });
}
