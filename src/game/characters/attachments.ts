import * as THREE from 'three';

/** Where something is held: a joint of the body, and how the thing sits there. */
export interface Hold {
  /** The joint's name. */
  joint: string;
  position?: readonly [x: number, y: number, z: number];
  /** Radians. */
  rotation?: readonly [x: number, y: number, z: number];
  scale?: number;
}

/** What the player's model can hold. Its joint gripR lies in the closed right hand, with y along the handle. */
export const PLAYER_HOLDS = {
  broom: { joint: 'gripR', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 },
} as const satisfies Record<string, Hold>;

/** One thing fastened to a joint. It follows every movement of the skeleton by itself. */
export class Attachment {
  private readonly mount = new THREE.Group();

  constructor(
    body: THREE.Object3D,
    readonly thing: THREE.Object3D,
    hold: Hold,
  ) {
    const joint = body.getObjectByName(hold.joint);
    if (!joint) throw new Error(`This body has no joint "${hold.joint}" to hold something.`);
    this.mount.name = `holds ${thing.name || 'something'}`;
    this.mount.add(thing);
    joint.add(this.mount);
    this.adjust(hold);
  }

  /** Moves the thing within the hand. */
  adjust({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }: Omit<Hold, 'joint'>): void {
    this.mount.position.set(...position);
    this.mount.rotation.set(...rotation);
    this.mount.scale.setScalar(scale);
  }

  /** Lets go. The thing still exists, but nowhere. */
  detach(): void {
    this.mount.removeFromParent();
    this.thing.removeFromParent();
  }
}
