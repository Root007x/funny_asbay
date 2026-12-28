import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Model } from '../assets/ModelLoader';
import { Attachment, PLAYER_HOLDS } from './attachments';
import type { ClipName } from './clips';
import type { Figure } from './Figure';
import { figureGeometry } from './figureGeometry';
import { ghostPlayer, inkMat, modelInkMat, modelSkinMat, skinMat } from './materials';

/** Below public/. Made by `npm run build:character`; docs/player-model.md tells what another model has to bring. */
export const PLAYER_MODEL = 'models/jharu-bhai.glb';

/** Every movement the player is asked for. */
const NEEDED = [
  ...['idle', 'walk', 'run', 'sprint', 'jump', 'land'],
  ...['swing', 'backlift', 'ready', 'six', 'cheer'],
] as const satisfies readonly ClipName[];
/** Above the hair. */
const HEIGHT = 2.36;

/** Says what a model lacks to be the player, or nothing. A model that lacks something is not used at all. */
export function lacks({ scene, clips }: Model): string[] {
  const joints = ['eyeL', 'eyeR', 'pupilL', 'pupilR', 'browL', 'browR', 'mouth', PLAYER_HOLDS.broom.joint];
  return [
    ...NEEDED.filter((name) => !clips.has(name)).map((name) => `the clip "${name}"`),
    ...['Body', 'Face', ...joints].filter((name) => !scene.getObjectByName(name)).map((name) => `"${name}"`),
  ];
}

/** The player from the model file. Every figure has its own skeleton; the shapes and clips are shared. */
export function playerFigure(model: Model, shadows: boolean): Figure {
  const root = clone(model.scene);
  const find = (name: string) => root.getObjectByName(name)!;
  const body = find('Body') as THREE.SkinnedMesh;
  const face = find('Face') as THREE.SkinnedMesh;
  const skeletons = new Set([body.skeleton, face.skeleton]);

  /** The same body once more in another material, moved by the same skeleton. */
  const again = (material: THREE.Material, renderOrder: number) => {
    const copy = new THREE.SkinnedMesh(body.geometry, material);
    copy.bind(body.skeleton, body.bindMatrix);
    copy.renderOrder = renderOrder;
    body.parent!.add(copy);
    return copy;
  };
  const outline = again(modelInkMat, 2);
  const ghost = again(ghostModel, 1);
  ghost.visible = false;
  for (const mesh of [body, face]) {
    mesh.material = modelSkinMat;
    mesh.renderOrder = 2;
  }
  body.castShadow = shadows;
  // The player is always in the picture, so working out the bounds of a moving body would be wasted.
  for (const mesh of [body, face, outline, ghost]) mesh.frustumCulled = false;

  const broom = new THREE.Group();
  broom.name = 'broom';
  const shape = figureGeometry('player').broom!;
  for (const material of [skinMat, inkMat]) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.renderOrder = 2;
    mesh.castShadow = shadows && material === skinMat;
    broom.add(mesh);
  }
  new Attachment(root, broom, PLAYER_HOLDS.broom);

  return {
    ...{ root, ghost, broom, blends: true, height: HEIGHT, mouth: find('mouth') },
    clips: (name) => model.clips.get(name),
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

const ghostModel = ghostPlayer.clone();
