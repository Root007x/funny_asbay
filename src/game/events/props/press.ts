import * as THREE from 'three';
import { ball, Parts, rbox, tube } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** The press conference: a podium and a camera on legs. */
export function addPressProps({ make, solid, joint, face }: PropKit): void {
  make('podium', 1, (_u, g) => {
    const p = new Parts()
      .add(rbox(1.5, 1.05, 0.7, 0.12), '#a5642a', 0, 0.52, 0)
      .add(rbox(1.75, 0.16, 0.95, 0.06), '#7d4a1e', 0, 1.1, 0);
    ['#e2283c', '#ffd23c', '#35c4c9', '#7b3fa0', '#2e9e4f'].forEach((c, i) =>
      p
        .add(tube(0.03, 0.03, 0.5, 6), '#5c606e', (i - 2) * 0.27, 1.35, 0.2, { rx: -0.4 })
        .add(ball(0.12, 10, 8), c, (i - 2) * 0.27, 1.6, 0.1),
    );
    solid(p, g);
    solid(
      new Parts()
        .add(rbox(0.12, 3, 0.12, 0.04), '#8b8fa0', -2.4, 1.5, -1.9)
        .add(rbox(0.12, 3, 0.12, 0.04), '#8b8fa0', 2.4, 1.5, -1.9),
      g,
    );
    face(g, 5, 1.5, 0, 2.3, -1.85, { bg: '#7a1f4d', words: 'জরুরি কথা (কিছু না)', flowers: true, px: 128 });
    face(g, 1.3, 0.5, 0, 0.62, 0.37, { bg: '#0b7f86', words: 'প্রশ্ন নিষেধ' });
  });
  make('camera', 1, (u, g) => {
    const p = new Parts();
    for (const a of [0, 2.1, 4.2])
      p.add(tube(0.045, 0.045, 1.5, 6), '#2a1626', Math.sin(a) * 0.3, 0.7, Math.cos(a) * 0.3, {
        rx: -Math.cos(a) * 0.4,
        rz: Math.sin(a) * 0.4,
      });
    solid(p, g);
    u.head = joint(g, 0, 1.6, 0);
    solid(
      new Parts()
        .add(rbox(0.8, 0.6, 0.55, 0.1), '#4b4f5c', 0, 0, 0)
        .add(tube(0.22, 0.27, 0.4, 14), '#2a1626', 0, 0, 0.42, { rx: Math.PI / 2 })
        .add(tube(0.17, 0.17, 0.05, 14), '#7be0ff', 0, 0, 0.63, { rx: Math.PI / 2 })
        .add(rbox(0.5, 0.26, 0.2, 0.05), '#fff6df', 0, 0.44, 0.1),
      u.head,
    );
    const star = new THREE.Shape();
    for (let i = 0; i < 24; i++) {
      const r = i % 2 ? 0.28 : i % 4 ? 0.62 : 1,
        a = (i / 24) * Math.PI * 2;
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    u.flash = new THREE.Mesh(
      new THREE.ShapeGeometry(star),
      new THREE.MeshBasicMaterial({ color: '#fffbe0', side: THREE.DoubleSide }),
    );
    u.flash.rotation.x = -0.7;
    u.flash.position.set(0, 2.1, 0.5);
    u.flash.visible = false;
    g.add(u.flash);
  });
}
