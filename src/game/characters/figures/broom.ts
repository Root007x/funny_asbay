import * as THREE from 'three';
import { Parts, tube } from '../shapes';

/** The broom the player carries. */
export function broomParts(): Parts {
  const b = new Parts()
    .add(tube(0.045, 0.045, 1.25, 8), '#a5642a', 0, 0.35, 0)
    .add(tube(0.11, 0.07, 0.2, 10), '#e2283c', 0, 1.0, 0)
    .add(tube(0.115, 0.115, 0.05, 10), '#ffd23c', 0, 1.03, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) / 4;
    b.add(
      new THREE.ConeGeometry(0.1, 0.95, 6),
      i % 2 ? '#f0c264' : '#dba23f',
      a * 0.26,
      1.45 - Math.abs(a) * 0.06,
      ((i % 3) - 1) * 0.06,
      { rz: Math.PI - a * 0.42 },
    );
  }
  return b;
}
