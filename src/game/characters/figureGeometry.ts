import * as THREE from 'three';
import { CAST, type CharacterKind } from './cast';
import { broomParts } from './figures/broom';
import { FIGURES } from './figures';
import { INK } from './palette';
import { ball, Parts, pill, rbox } from './shapes';
import type { FigureSpec } from './types';

export interface FigureGeometry {
  spec: FigureSpec;
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  /** Fine things on the face, drawn without the outline. Empty until a sculpted head brings them. */
  detail: THREE.BufferGeometry;
  armL: THREE.BufferGeometry;
  armR: THREE.BufferGeometry;
  legL: THREE.BufferGeometry;
  legR: THREE.BufferGeometry;
  eyeWhite: THREE.BufferGeometry;
  pupil: THREE.BufferGeometry;
  brow: THREE.BufferGeometry;
  mouth: THREE.BufferGeometry;
  ghost: THREE.BufferGeometry;
  broom: THREE.BufferGeometry | null;
}

const cache = new Map<CharacterKind, FigureGeometry>();

/** The merged shapes of one kind of person, built once and shared by all of that kind. */
export function figureGeometry(kind: CharacterKind): FigureGeometry {
  const known = cache.get(kind);
  if (known) return known;

  const p: FigureSpec = {
    torso: new Parts(),
    head: new Parts(),
    armL: new Parts(),
    armR: new Parts(),
    legL: new Parts(),
    legR: new Parts(),
    eye: 0.16,
    eyeY: 0.42,
    eyeZ: 0.38,
    mouthY: 0.12,
    shoulder: [0.4, 0.6],
    neck: 0.8,
  };
  FIGURES[kind](p);

  const { leg } = CAST[kind];
  const built: FigureGeometry = {
    spec: p,
    torso: p.torso.build(),
    head: p.head.build(),
    detail: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(), 3)),
    armL: p.armL.build(),
    armR: p.armR.build(),
    legL: p.legL.build(),
    legR: p.legR.build(),
    eyeWhite: new Parts().add(ball(p.eye, 14, 12), '#ffffff').build(),
    pupil: new Parts()
      .add(ball(p.eye * 0.5, 10, 8), '#1a0f14')
      .add(ball(p.eye * 0.16, 6, 5), '#ffffff', p.eye * 0.2, p.eye * 0.22, p.eye * 0.38)
      .build(),
    brow: new Parts()
      .add(pill(p.brow ? 0.024 : 0.04, p.brow ? 0.13 : 0.2, 6), p.brow ?? INK, 0, 0, 0, { rz: Math.PI / 2 })
      .build(),
    mouth: new Parts()
      .add(ball(0.14, 14, 10), '#5b0f1e', 0, 0, 0, { sz: 0.55 })
      .add(ball(0.09, 10, 8), '#ff6b7d', 0, -0.06, 0.035, { sz: 0.6, sy: 0.6 })
      .add(rbox(0.18, 0.05, 0.05, 0.02), '#ffffff', 0, 0.085, 0.05)
      .build(),
    ghost: new Parts()
      .add(pill(0.36, leg + 0.5, 8), '#ffffff', 0, (leg + 1) / 2, 0)
      .add(ball(0.46 * (p.headScale ?? 1), 12, 8), '#ffffff', 0, leg + p.neck + 0.42 * (p.headScale ?? 1), 0)
      .build(),
    broom: kind === 'player' ? broomParts().build() : null,
  };
  cache.set(kind, built);
  return built;
}
