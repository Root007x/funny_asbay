import * as THREE from 'three';
import { CAST, type CastMember, type CharacterKind } from './cast';
import { CLIPS, withoutBroom } from './clips';
import type { Figure } from './Figure';
import { figureGeometry } from './figureGeometry';
import { ghostPlayer, ghostRunner, inkMat, skinMat } from './materials';

/** Room above the head for a horn or a wave of hair. */
const HEADROOM: Partial<Record<CharacterKind, number>> = { mic: 1.75, selfie: 1.4 };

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
  skin(g.head, head);
  const [shoulderX, shoulderY] = s.shoulder;
  skin(g.armL, joint('armL', hips, shoulderX, shoulderY, 0));
  skin(g.legL, joint('legL', base, 0.17, 0, 0));
  const armR = joint('armR', hips, -shoulderX, shoulderY, 0);
  skin(g.armR, armR);
  skin(g.legR, joint('legR', base, -0.17, 0, 0));

  const eyes = [1, -1].map((side) => {
    const group = new THREE.Group();
    group.position.set(side * s.eye * 1.12, s.eyeY, s.eyeZ);
    head.add(group);
    skin(g.eyeWhite, group, { shadow: false });
    const pupil = skin(g.pupil, group, { ink: false, shadow: false });
    pupil.position.z = s.eye * 0.72;
    const brow = skin(g.brow, head, { ink: false, shadow: false });
    brow.position.set(side * s.eye * 1.2, s.eyeY + s.eye * 1.35, s.eyeZ + 0.06);
    return { group, pupil, brow, side, browY: brow.position.y };
  });
  const mouth = skin(g.mouth, head, { ink: false, shadow: false });
  mouth.position.set(0, s.mouthY, s.eyeZ + 0.07);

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
  return {
    ...{ root, eyes, mouth, ghost, broom, blends: false },
    clips: (name) => (broom ? CLIPS[name] : withoutBroom(CLIPS[name])),
    height: cast.leg + s.neck + (HEADROOM[kind] ?? 1.1),
    // The shapes are shared by everybody of this kind.
    dispose: () => {},
  };
}
