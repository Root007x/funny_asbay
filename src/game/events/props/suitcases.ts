import * as THREE from 'three';
import { ball, Parts, rbox } from '../../characters/shapes';
import { SUITCASES } from '../../dialogue/eventLines';
import { caseName } from './types';
import type { PropKit } from './PropKit';

/** Five suitcases, one per colour. */
export function addSuitcases({ make, solid, face }: PropKit): void {
  SUITCASES.forEach(({ name, colour: col }, i) =>
    make(caseName(i), 1, (_u, g) => {
      solid(
        new Parts()
          .add(rbox(1.15, 0.72, 0.42, 0.12), col, 0, 0.44, 0)
          .add(rbox(0.12, 0.74, 0.45, 0.04), '#5a3218', -0.32, 0.44, 0)
          .add(rbox(0.12, 0.74, 0.45, 0.04), '#5a3218', 0.32, 0.44, 0)
          .add(new THREE.TorusGeometry(0.17, 0.045, 6, 12, Math.PI), '#2a1626', 0, 0.8, 0)
          .add(ball(0.06), '#ffd23c', 0, 0.55, 0.22),
        g,
      );
      face(g, 0.4, 0.28, 0, 0.34, 0.225, {
        words: name,
        bg: '#fff6df',
        edge: '#2a1626',
        ink: '#ffd23c',
        px: 64,
        size: 40,
      });
    }),
  );
}
