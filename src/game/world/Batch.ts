import * as THREE from 'three';
import { SURFACE_NAMES, type Surface } from './surfaces';

/** Merges many coloured shapes into one geometry, small in memory: 20 bytes for each point. */
export class Batch {
  private readonly list: { geometry: THREE.BufferGeometry; color: THREE.Color; surface: Surface }[] = [];
  private points = 0;
  private corners = 0;

  /** Adds a shape that already lies where it belongs. It is used up: its geometry is freed later. */
  add(geometry: THREE.BufferGeometry, color: string, surface: Surface): void {
    this.list.push({ geometry, color: new THREE.Color(color), surface });
    const { count } = geometry.attributes.position;
    this.points += count;
    this.corners += geometry.index?.count ?? count;
  }

  get empty(): boolean {
    return this.list.length === 0;
  }

  build(): THREE.BufferGeometry {
    const position = new Float32Array(this.points * 3);
    const normal = new Int8Array(this.points * 4);
    const color = new Uint8Array(this.points * 4);
    const index = this.points > 65535 ? new Uint32Array(this.corners) : new Uint16Array(this.corners);
    let at = 0;
    let corner = 0;
    for (const { geometry, color: c, surface } of this.list) {
      const { position: p, normal: n } = geometry.attributes;
      const layer = SURFACE_NAMES.indexOf(surface);
      position.set(p.array, at * 3);
      for (let i = 0; i < p.count; i++) {
        const k = (at + i) * 4;
        normal.set([n.getX(i) * 127, n.getY(i) * 127, n.getZ(i) * 127, 0], k);
        color.set([c.r * 255 + 0.5, c.g * 255 + 0.5, c.b * 255 + 0.5, layer], k);
      }
      const corners = geometry.index?.count ?? p.count;
      for (let i = 0; i < corners; i++) index[corner++] = at + (geometry.index?.getX(i) ?? i);
      at += p.count;
      geometry.dispose();
    }
    this.list.length = 0;
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
    merged.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
    merged.setIndex(new THREE.BufferAttribute(index, 1));
    merged.computeBoundingSphere();
    return merged;
  }
}
