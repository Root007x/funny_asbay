import type * as THREE from 'three';
import type { ClipSource } from './Animator';

export interface EyeParts {
  group: THREE.Object3D;
  pupil: THREE.Object3D;
  brow: THREE.Object3D;
  /** 1 for the figure's left, -1 for its right. */
  side: number;
  /** The brow's height at rest. */
  browY: number;
}

/** How a person looks: the shapes, what the clips can move and what the moods can move. Person brings it to life. */
export interface Figure {
  /** Stands on the ground and faces +z. The clips find their joints below it. */
  readonly root: THREE.Object3D;
  readonly clips: ClipSource;
  readonly eyes: readonly EyeParts[];
  readonly mouth: THREE.Object3D;
  /** Seen through walls. */
  readonly ghost: THREE.Mesh;
  /** What the hand holds, with its far end along +y. */
  readonly broom: THREE.Object3D | null;
  /**
   * Whether one clip can fade into another at any moment. The simple figures cannot: a full turn is a plain number to
   * them, and fading it out would turn them all the way back.
   */
  readonly blends: boolean;
  /** Where a speech bubble may sit. */
  readonly height: number;
  /** Frees what only this one figure uses. */
  dispose(): void;
}
