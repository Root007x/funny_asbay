import * as THREE from 'three';

/**
 * Frees what a tree of objects keeps in the graphics card: shapes, materials and their textures. Whatever is still
 * used elsewhere is only sent there again when it is next drawn.
 */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
    const mesh = o as THREE.Mesh;
    mesh.geometry.dispose();
    for (const material of [mesh.material].flat()) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
    if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
  });
}
