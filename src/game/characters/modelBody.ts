import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Model } from '../assets/ModelLoader';
import type { Figure } from './Figure';
import { modelInkMat, modelSkinMat } from './materials';

/** What the moods move. */
const FACE_JOINTS = ['eyeL', 'eyeR', 'pupilL', 'pupilR', 'browL', 'browR', 'mouth'] as const;

/** A copy of a model: its own joints, but the shapes, clips and materials of all copies. */
export interface ModelBody extends Pick<Figure, 'root' | 'eyes' | 'mouth'> {
  body: THREE.SkinnedMesh;
  face: THREE.SkinnedMesh;
  /** The dark edge round the body. */
  outline: THREE.SkinnedMesh;
  find: (name: string) => THREE.Object3D;
  /** The same body once more in another material, moved by the same skeleton. */
  again: (material: THREE.Material, renderOrder: number) => THREE.SkinnedMesh;
  dispose: () => void;
}

/** Says what any model lacks to be a body, or nothing. */
export function bodyLacks({ scene }: Model, joints: readonly string[] = []): string[] {
  return ['Body', 'Face', ...FACE_JOINTS, ...joints]
    .filter((name) => !scene.getObjectByName(name))
    .map((name) => `"${name}"`);
}

export function modelBody(model: Model, shadows: boolean): ModelBody {
  const root = clone(model.scene);
  const find = (name: string) => root.getObjectByName(name)!;
  const body = find('Body') as THREE.SkinnedMesh;
  const face = find('Face') as THREE.SkinnedMesh;
  const skeletons = new Set([body.skeleton, face.skeleton]);

  const again = (material: THREE.Material, renderOrder: number) => {
    const copy = new THREE.SkinnedMesh(body.geometry, material);
    copy.bind(body.skeleton, body.bindMatrix);
    copy.renderOrder = renderOrder;
    body.parent!.add(copy);
    return copy;
  };
  const outline = again(modelInkMat, 2);
  for (const mesh of [body, face]) {
    mesh.material = modelSkinMat;
    mesh.renderOrder = 2;
  }
  body.castShadow = shadows;
  return {
    ...{ root, body, face, outline, find, again, mouth: find('mouth') },
    eyes: (['L', 'R'] as const).map((side) => {
      const brow = find(`brow${side}`);
      return {
        ...{ group: find(`eye${side}`), pupil: find(`pupil${side}`), brow, browY: brow.position.y },
        side: side === 'L' ? 1 : -1,
      };
    }),
    dispose: () => skeletons.forEach((s) => s.dispose()),
  };
}
