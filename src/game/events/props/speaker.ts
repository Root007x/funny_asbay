import * as THREE from 'three';
import { Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** Three loudspeakers on poles. */
export function addSpeakers({ make, solid, joint }: PropKit): void {
  make('speaker', 3, (u, g) => {
    solid(
      new Parts()
        .add(tube(0.1, 0.13, 3, 8), '#8b8fa0', 0, 1.5, 0)
        .add(tube(0.5, 0.6, 0.25, 12), '#4b4f5c', 0, 0.12, 0)
        .add(rbox(0.6, 0.6, 0.4, 0.08), '#ffd23c', 0, 1.1, 0.14),
      g,
    );
    u.horn = joint(g, 0, 3, 0);
    solid(
      new Parts()
        .add(tube(0.72, 0.13, 0.95, 18), '#ff9d2e', 0, 0.1, 0.45, { rx: 1.35 })
        .add(tube(0.6, 0.6, 0.05, 18), '#7a1f4d', 0, 0.2, 0.9, { rx: 1.35 })
        .add(tube(0.17, 0.17, 0.4, 10), '#4b4f5c', 0, 0, -0.1, { rx: 1.35 }),
      u.horn,
    );
    u.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }));
    u.lamp.position.set(0, 1.55, 0.22);
    g.add(u.lamp);
  });
}
