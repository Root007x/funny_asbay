import type * as THREE from 'three';
import type { PanelStyle } from '../../world/paint';

/** A flat painted face whose words can change. */
export interface PaintedFace {
  mesh: THREE.Mesh;
  write(words: string, more?: PanelStyle): void;
  /** Paints the same words again, once the font has loaded. */
  repaint(): void;
}

type NoParts = Record<never, never>;
type SuitcaseName = `case${0 | 1 | 2 | 3 | 4}`;
export const caseName = (index: number) => `case${index}` as SuitcaseName;

/** The moving parts of every prop, by name. */
export interface PropParts extends Record<SuitcaseName, NoParts> {
  dateMachine: { reels: PaintedFace[]; sign: PaintedFace; lever: THREE.Group };
  gate: { sign: PaintedFace; bar: THREE.Group };
  podium: NoParts;
  camera: { head: THREE.Group; flash: THREE.Mesh };
  phone: { screen: PaintedFace };
  clockBoard: { num: PaintedFace };
  button: { cap: THREE.Group };
  van: { dish: THREE.Group };
  paper: NoParts;
  car: { light: THREE.Group; flag: THREE.Group };
  chicken: { wings: THREE.Group[] };
  door: { leaf: THREE.Group };
  pad: { word: PaintedFace };
  stage: NoParts;
  rumourStall: NoParts;
  gossip: { up: THREE.Group };
  truth: { up: THREE.Group };
  speaker: { horn: THREE.Group; lamp: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> };
  ring: { mat: THREE.MeshBasicMaterial; fill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> };
  marker: NoParts;
}

export type PropName = keyof PropParts;

export interface Prop<K extends PropName = PropName> {
  name: K;
  /** Where it stands on the street. */
  group: THREE.Group;
  /** Moves within the prop; set straight whenever it is borrowed. */
  body: THREE.Group;
  parts: PropParts[K];
  busy: boolean;
}
