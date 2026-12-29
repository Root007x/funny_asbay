import * as THREE from 'three';
import type { CharacterKind } from './cast';
import { figureGeometry } from './figureGeometry';

/** Those with a sculpted head in public/models/heads; see tools/character/heads.ts. */
export const SCULPTED = [
  'neta',
  'chamcha',
  'chakhor',
  'mic',
  'selfie',
  'patwari',
  'hasnat',
  'jamaat',
  'apa',
  'fakhrul',
] as const;

/** Reads one shape that starts at `from`, and says where the next one starts. */
export function readShape(data: ArrayBuffer, from: number): [THREE.BufferGeometry, number] {
  const [points, corners] = new Uint32Array(data, from, 2);
  let at = from + 8;
  const take = (bytes: number) => {
    const start = at;
    at += Math.ceil(bytes / 4) * 4;
    return start;
  };
  const position = new Int16Array(data, take(points * 6), points * 3);
  const normal = new Int8Array(data, take(points * 3), points * 3);
  const color = new Uint8Array(data, take(points * 3), points * 3);
  const index = new Uint16Array(data, take(corners * 2), corners);
  const paint = new Float32Array(points * 3);
  const c = new THREE.Color();
  for (let i = 0; i < points; i++)
    c.setRGB(color[i * 3] / 255, color[i * 3 + 1] / 255, color[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(
      paint,
      i * 3,
    );
  const shape = new THREE.BufferGeometry();
  shape.setAttribute(
    'position',
    new THREE.BufferAttribute(
      Float32Array.from(position, (v) => v / 8192),
      3,
    ),
  );
  shape.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      Float32Array.from(normal, (v) => v / 127),
      3,
    ),
  );
  shape.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  shape.setIndex(new THREE.BufferAttribute(index.slice(), 1));
  shape.computeBoundingSphere();
  return [shape, at];
}

/** Puts a shape in the place of another one, for everybody who is drawn with it. */
function become(old: THREE.BufferGeometry, shape: THREE.BufferGeometry): void {
  old.dispose();
  old.copy(shape);
  shape.dispose();
}

/** Fetches the heads and puts them on. One that fails to come leaves the simple head where it is. */
export function loadSculptedHeads(): void {
  for (const kind of SCULPTED satisfies readonly CharacterKind[]) {
    void fetch(`${import.meta.env.BASE_URL}models/heads/${kind}.bin`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))
      .then((data) => {
        const [head, next] = readShape(data, 0);
        const [fine] = readShape(data, next);
        const shapes = figureGeometry(kind);
        become(shapes.head, head);
        become(shapes.detail, fine);
      })
      .catch((error: unknown) => console.warn(`No sculpted head for ${kind}.`, error));
  }
}
