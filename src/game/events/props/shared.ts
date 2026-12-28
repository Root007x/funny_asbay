import * as THREE from 'three';
import { Parts, rbox } from '../../characters/shapes';
import type { PropKit } from './PropKit';

/** Ground rings and the marker that floats over the next goal. */
export function addSharedProps({ make, solid }: PropKit): void {
  const ringGeo = new THREE.RingGeometry(0.86, 1, 48),
    disc = new THREE.CircleGeometry(0.86, 40);
  make('ring', 2, (u, g) => {
    u.mat = new THREE.MeshBasicMaterial({
      color: '#ffd23c',
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(ringGeo, u.mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.1;
    g.add(m);
    u.fill = new THREE.Mesh(
      disc,
      new THREE.MeshBasicMaterial({ color: '#ffd23c', transparent: true, opacity: 0.25, depthWrite: false }),
    );
    u.fill.rotation.x = -Math.PI / 2;
    u.fill.position.y = 0.09;
    g.add(u.fill);
  });
  make('marker', 1, (_u, g) => {
    solid(
      new Parts()
        .add(new THREE.ConeGeometry(0.62, 0.75, 4), '#e2283c', 0, 0, 0, { rx: Math.PI, sz: 0.35 })
        .add(rbox(0.42, 0.6, 0.26, 0.05), '#e2283c', 0, 0.6, 0),
      g,
    );
  });
}
