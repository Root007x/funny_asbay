import * as THREE from 'three';

interface Joint {
  joint: THREE.Object3D;
  /** The turn and place that the clip gave it. */
  turn: THREE.Quaternion;
  place: THREE.Vector3;
  /** How far the body was from the clip's first pose when it changed. */
  turnOff: THREE.Quaternion;
  placeOff: THREE.Vector3;
}

const NO_TURN = new THREE.Quaternion();
const share = new THREE.Quaternion();

/**
 * Goes over from any pose to a clip that has just begun: the difference between the two is worked out once and fades
 * away on top of the clip. Fading two moving clips into each other makes an arm jump to the other side when they turn
 * it half round from each other; this cannot, because the difference never changes its direction.
 */
export class PoseBlend {
  private readonly joints: Joint[];
  private seconds = 0;
  private passed = 0;
  private fresh = false;

  constructor(joints: readonly THREE.Object3D[]) {
    this.joints = joints.map((joint) => ({
      joint,
      turn: joint.quaternion.clone(),
      place: joint.position.clone(),
      turnOff: new THREE.Quaternion(),
      placeOff: new THREE.Vector3(),
    }));
  }

  /** Call it before another clip starts. The body goes on from how it stands now, also in the middle of a blend. */
  begin(seconds: number): void {
    this.fresh = seconds > 0;
    this.seconds = seconds;
    this.passed = 0;
    if (!this.fresh) return;
    for (const { joint, turnOff, placeOff } of this.joints) {
      turnOff.copy(joint.quaternion);
      placeOff.copy(joint.position);
    }
  }

  /** Call it before the clip moves on: the mixer writes only what has changed since it last wrote. */
  undo(): void {
    for (const { joint, turn, place } of this.joints) {
      joint.quaternion.copy(turn);
      joint.position.copy(place);
    }
  }

  /** Call it after the clip has moved on. */
  apply(dt: number): void {
    const { joints, fresh, seconds } = this;
    for (const { joint, turn, place, turnOff, placeOff } of joints) {
      turn.copy(joint.quaternion);
      place.copy(joint.position);
      if (!fresh) continue;
      turnOff.multiply(share.copy(turn).invert());
      placeOff.sub(place);
    }
    this.fresh = false;
    if (this.passed >= seconds) return;
    this.passed += dt;
    const t = Math.min(1, this.passed / seconds);
    const left = 1 - t * t * (3 - 2 * t);
    for (const { joint, turnOff, placeOff } of joints) {
      joint.quaternion.premultiply(share.slerpQuaternions(NO_TURN, turnOff, left));
      joint.position.addScaledVector(placeOff, left);
    }
  }
}
