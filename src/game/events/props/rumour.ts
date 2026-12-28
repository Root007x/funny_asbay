import * as THREE from 'three';
import { Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The rumour market: a stall, red gossip and green truths. */
export function addRumourProps({ make, solid, joint, face, once }: PropKit): void {
  make('rumourStall', 1, (_u, g) => {
    const p = new Parts().add(rbox(2.8, 0.9, 1.1, 0.1), '#7b3fa0', 0, 0.45, 0);
    for (const s of [-1, 1]) p.add(tube(0.06, 0.06, 2.6, 7), '#7d4a1e', s * 1.35, 1.3, -0.45);
    for (let i = 0; i < 5; i++)
      p.add(rbox(0.6, 0.1, 1.9, 0.04), i % 2 ? '#fff3d6' : '#ff5a8a', -1.2 + i * 0.6, 2.62, 0, { rx: 0.2 });
    solid(p, g);
    face(g, 2.6, 0.56, 0, 2.15, 0.98, { bg: '#26547c', words: 'গুজবের হাট' });
  });
  const balloonGeo = (col: string) =>
    new Parts()
      .add(rbox(1.7, 0.95, 0.4, 0.3), col, 0, 0, 0)
      .add(new THREE.ConeGeometry(0.2, 0.42, 8), col, -0.35, -0.6, 0, { rx: Math.PI, rz: 0.35 });
  make('gossip', 6, (u, g) => {
    u.up = joint(g, 0, 1.7, 0);
    solid(
      once('gossip', () => balloonGeo('#ff5a5a')),
      u.up,
    );
    face(u.up, 1.25, 0.56, 0, 0.02, 0.21, { words: 'গুজব', bg: '#e2283c', edge: '#e2283c', px: 72, size: 44 });
  });
  make('truth', 3, (u, g) => {
    u.up = joint(g, 0, 1.7, 0);
    solid(
      once('truth', () => balloonGeo('#5fd08a')),
      u.up,
    );
    face(u.up, 1.25, 0.56, 0, 0.02, 0.21, { words: 'সত্যি', bg: '#1f7a45', edge: '#1f7a45', px: 72, size: 44 });
  });
}
