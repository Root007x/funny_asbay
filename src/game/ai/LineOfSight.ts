import * as THREE from 'three';

export interface Eye {
  x: number;
  y: number;
  z: number;
}

/**
 * Whether anything solid lies between two points. Only what was registered with block() can: people, particles, signs
 * and small things never do. One is enough for everybody.
 */
export class LineOfSight {
  /** How many rays were cast so far. */
  rays = 0;

  private readonly blockers = new Set<THREE.Object3D>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly hits: THREE.Intersection[] = [];
  private readonly from = new THREE.Vector3();
  private readonly way = new THREE.Vector3();

  /**
   * Lets things block the view, with everything in them. They need not be in a scene; if one is moved, update its
   * matrixWorld. Call the result to let the view through again.
   */
  block(...objects: readonly THREE.Object3D[]): () => void {
    for (const object of objects) {
      object.updateWorldMatrix(true, true);
      this.blockers.add(object);
    }
    return () => objects.forEach((object) => this.blockers.delete(object));
  }

  clear(from: Readonly<Eye>, to: Readonly<Eye>): boolean {
    const { raycaster, hits, way } = this;
    this.rays++;
    this.from.set(from.x, from.y, from.z);
    way.set(to.x, to.y, to.z).sub(this.from);
    const far = way.length();
    if (far < 1e-6) return true;
    raycaster.set(this.from, way.divideScalar(far));
    raycaster.far = far;
    for (const object of this.blockers) {
      hits.length = 0;
      try {
        raycaster.intersectObject(object, true, hits);
      } catch (error) {
        console.warn(`"${object.name || object.type}" has no shape that could block the view.`, error);
        this.blockers.delete(object);
        continue;
      }
      // One is enough.
      if (hits.length) return false;
    }
    return true;
  }
}
