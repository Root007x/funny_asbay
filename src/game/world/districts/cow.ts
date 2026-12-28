import * as THREE from 'three';
import { INK } from '../../characters/palette';
import { inkMat, skinMat } from '../../characters/materials';
import { ball, Parts, pill, rbox, tube } from '../../characters/shapes';
import type { StreetBuilder } from '../StreetBuilder';

/** The cow, who saw nothing. Returns where it stands and how it moves. */
export function buildCow(s: StreetBuilder): { x: number; z: number; update(t: number): void } {
  const { block, blockView, scene, shadows } = s;
  const cow = new THREE.Group();
  cow.position.set(4, 0, 1.4);
  const cowMesh = (p: Parts, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(p.build(), skinMat);
    m.castShadow = shadows;
    m.position.set(x, y, z);
    cow.add(m);
    const o = new THREE.Mesh(m.geometry, inkMat);
    m.add(o);
    return m;
  };
  const body = new Parts()
    .add(rbox(1.9, 0.95, 0.95, 0.35), '#fff6e6', 0, 1.05, 0)
    .add(ball(0.32), '#8b4a2b', 0.45, 1.25, 0.32, { sz: 0.6 })
    .add(ball(0.4), '#8b4a2b', -0.4, 1.2, 0.26, { sz: 0.65 })
    .add(ball(0.35), '#8b4a2b', -0.1, 1.4, -0.2)
    .add(ball(0.2), '#ffb3b8', -0.4, 0.6, 0);
  for (const [a, b] of [
    [0.65, 0.3],
    [0.65, -0.3],
    [-0.65, 0.3],
    [-0.65, -0.3],
  ])
    body.add(tube(0.13, 0.11, 0.7, 8), '#fff6e6', a, 0.38, b).add(tube(0.13, 0.14, 0.14, 8), '#3b2418', a, 0.07, b);
  cowMesh(body, 0, 0, 0);
  const cowHead = cowMesh(
    new Parts()
      .add(rbox(0.7, 0.55, 0.55, 0.2), '#fff6e6', 0.25, 0, 0)
      .add(rbox(0.3, 0.42, 0.5, 0.15), '#ffb3b8', 0.6, -0.08, 0)
      .add(ball(0.05), INK, 0.76, -0.05, 0.12)
      .add(ball(0.05), INK, 0.76, -0.05, -0.12)
      .add(ball(0.13), '#ffffff', 0.38, 0.2, 0.25)
      .add(ball(0.07), INK, 0.45, 0.2, 0.34)
      .add(ball(0.13), '#ffffff', 0.38, 0.2, -0.25)
      .add(ball(0.07), INK, 0.45, 0.2, -0.34)
      .add(new THREE.ConeGeometry(0.08, 0.36, 7), '#e8d6ad', 0.02, 0.42, 0.24, { rx: 0.35 })
      .add(new THREE.ConeGeometry(0.08, 0.36, 7), '#e8d6ad', 0.02, 0.42, -0.24, { rx: -0.35 })
      .add(ball(0.17), '#8b4a2b', -0.05, 0.15, 0.4, { sy: 0.5, sx: 0.6 })
      .add(ball(0.17), '#8b4a2b', -0.05, 0.15, -0.4, { sy: 0.5, sx: 0.6 })
      .add(new THREE.TorusGeometry(0.33, 0.06, 6, 14), '#ff5a8a', -0.2, -0.2, 0, { ry: Math.PI / 2 }),
    1.05,
    1.5,
    0,
  );
  const cowTail = cowMesh(
    new Parts().add(pill(0.04, 0.65, 6), '#fff6e6', 0, -0.35, 0).add(ball(0.11), '#3b2418', 0, -0.75, 0),
    -0.95,
    1.35,
    0,
  );
  scene.add(cow);
  block(4.1, 1.4, 2.6, 1.1, { as: 'animal' });
  blockView({ x0: 2.9, x1: 5.8, y0: 0, y1: 1.9, z0: 0.9, z1: 1.9 });
  return {
    x: 4.1,
    z: 1.4,
    update(t) {
      cowHead.rotation.z = Math.sin(t * 1.3) * 0.12;
      cowHead.rotation.y = Math.sin(t * 0.7) * 0.3;
      cowTail.rotation.x = Math.sin(t * 3) * 0.6;
    },
  };
}
