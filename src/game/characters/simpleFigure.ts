import * as THREE from 'three';
import { CAST, type CastMember, type CharacterKind } from './cast';
import { CLIPS, withoutBroom } from './clips';
import type { Figure } from './Figure';
import { figureGeometry } from './figureGeometry';
import { ghostPlayer, ghostRunner, inkMat, skinMat } from './materials';
import { nameTag } from './nameTag';

/** Room above the head for a horn or a wave of hair. */
const HEADROOM: Partial<Record<CharacterKind, number>> = { mic: 1.4 };

/** A figure put together from simple shapes, with stiff limbs. It needs no file. */
export function simpleFigure(kind: CharacterKind, shadows: boolean): Figure {
  const root = new THREE.Group();
  const cast: CastMember = CAST[kind];
  const g = figureGeometry(kind);
  const s = g.spec;

  // The clips move these joints by name.
  const joint = (name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Group();
    o.name = name;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const skin = (geometry: THREE.BufferGeometry, parent: THREE.Object3D, { ink = true, shadow = true } = {}) => {
    const mesh = new THREE.Mesh(geometry, skinMat);
    mesh.castShadow = shadows && shadow;
    mesh.renderOrder = 2;
    parent.add(mesh);
    if (ink) {
      const outline = new THREE.Mesh(geometry, inkMat);
      outline.renderOrder = 2;
      parent.add(outline);
    }
    return mesh;
  };

  const tilt = joint('tilt', root);
  const base = joint('base', tilt, 0, cast.leg, 0);
  const hips = joint('hips', base);
  skin(g.torso, joint('torso', hips));
  const head = joint('head', hips, 0, s.neck, 0);
  // Inside the joint, so that the clips that tip the head carry the whole face with it.
  const face = joint('face', head);
  face.scale.setScalar(s.headScale ?? 1);
  skin(g.head, face);
  skin(g.detail, face, { ink: false, shadow: false });
  const [shoulderX, shoulderY] = s.shoulder;
  skin(g.armL, joint('armL', hips, shoulderX, shoulderY, 0));
  skin(g.legL, joint('legL', base, 0.17, 0, 0));
  const armR = joint('armR', hips, -shoulderX, shoulderY, 0);
  skin(g.armR, armR);
  skin(g.legR, joint('legR', base, -0.17, 0, 0));

  const eyes = [1, -1].map((side) => {
    const group = new THREE.Group();
    group.position.set(side * s.eye * 1.12, s.eyeY, s.eyeZ);
    face.add(group);
    // The moods scale the group, so the lasting size is on a holder inside it.
    const ballOfEye = new THREE.Group();
    ballOfEye.scale.setScalar(s.eyeScale ?? 1);
    group.add(ballOfEye);
    skin(g.eyeWhite, ballOfEye, { shadow: false });
    const pupil = skin(g.pupil, ballOfEye, { ink: false, shadow: false });
    pupil.position.z = s.eye * 0.72;
    const brow = skin(g.brow, face, { ink: false, shadow: false });
    brow.position.set(side * s.eye * 1.2, s.eyeY + s.eye * 1.35, s.eyeZ + 0.06);
    return { group, pupil, brow, side, browY: brow.position.y };
  });
  // Its own holder, so that the moods can still open and close the mouth.
  const lips = joint('lips', face, 0, s.mouthY, s.eyeZ + 0.07);
  lips.scale.setScalar(s.mouthScale ?? 1);
  const mouth = skin(g.mouth, lips, { ink: false, shadow: false });

  let broom: THREE.Object3D | null = null;
  if (g.broom) {
    broom = joint('broom', armR, 0, -0.53, 0.02);
    broom.rotation.x = 0.5;
    skin(g.broom, broom);
  }

  const ghost = new THREE.Mesh(g.ghost, kind === 'player' ? ghostPlayer : ghostRunner);
  ghost.renderOrder = 1;
  ghost.visible = false;
  root.add(ghost);
  const height = cast.leg + s.neck + (HEADROOM[kind] ?? 1.1) * (s.headScale ?? 1);
  const tag = cast.tagged ? nameTag(cast.name, cast.bubble ?? '#ffffff') : null;
  if (tag) {
    tag.position.y = height + 0.2;
    root.add(tag);
  }
  return {
    ...{ root, eyes, mouth, ghost, broom, blends: false },
    clips: (name) => (broom ? CLIPS[name] : withoutBroom(CLIPS[name])),
    height,
    // The shapes are shared by everybody of this kind.
    dispose: () => {},
  };
}
