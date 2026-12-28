import * as THREE from 'three';
import type { Model } from '../assets/ModelLoader';
import { Attachment, PLAYER_HOLDS } from './attachments';
import type { ClipName } from './clips';
import type { Figure } from './Figure';
import { figureGeometry } from './figureGeometry';
import { ghostPlayer, inkMat, skinMat } from './materials';
import { bodyLacks, modelBody } from './modelBody';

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
export function lacks(model: Model): string[] {
  return [
    ...NEEDED.filter((name) => !model.clips.has(name)).map((name) => `the clip "${name}"`),
    ...bodyLacks(model, [PLAYER_HOLDS.broom.joint]),
  ];
}

/** The player from the model file. Every figure has its own skeleton; the shapes and clips are shared. */
export function playerFigure(model: Model, shadows: boolean): Figure {
  const { root, body, face, outline, again, eyes, mouth, dispose } = modelBody(model, shadows);
  const ghost = again(ghostModel, 1);
  ghost.visible = false;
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
    ...{ root, ghost, broom, eyes, mouth, dispose, blends: true, height: HEIGHT },
    clips: (name) => model.clips.get(name),
  };
}

const ghostModel = ghostPlayer.clone();
