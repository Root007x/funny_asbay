import * as THREE from 'three';
import { clamp, type Vec } from './sdf.ts';
import { JOINT_NAMES, JOINTS, jointAt, type JointName } from './skeleton.ts';

/** Turns about x, y and z, in radians. */
export type Turn = readonly [x: number, y: number, z: number];

export interface ArmPose {
  /** The upper arm, from hanging straight down: x back, z outward on the left. */
  x: number;
  z: number;
  /** The elbow. */
  bend: number;
}
export interface FootPose {
  /** Where the ball of the foot is, from the middle of the body on the ground. */
  ball: Vec;
  /** Heel up. */
  pitch: number;
  /** Toes to the left. */
  yaw?: number;
}
export interface Pose {
  /** Turns the whole figure about its place on the ground. */
  spin?: number;
  /** Moves the hips from where they stand. */
  hips?: Vec;
  /** The whole pelvis, legs not included. */
  pelvis?: Turn;
  /** Shared out over hips, spine and chest. */
  trunk?: Turn;
  head?: Turn;
  tails?: number;
  armL: ArmPose;
  armR: ArmPose;
  /** The held thing against the right upper arm: 0 is straight up along it, positive tips it ahead. */
  held: number;
  /** How the handle stands against the chest instead, tipped ahead and outward from upright, and how much that counts. */
  carry?: readonly [ahead: number, out: number, share?: number];
  /** How far the left hand is closed, 0 to 1. */
  curl?: number;
  /** How much the left hand holds the handle too, 0 to 1. */
  bothHands?: number;
  /** Left out: the legs of whatever plays underneath go on. */
  feet?: { L: FootPose; R: FootPose };
}

const RADIANS = Math.PI / 180;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
/** From the arm as it was modelled, 45 degrees out, to hanging straight down. */
const HANG = {
  L: new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -45 * RADIANS),
  R: new THREE.Quaternion().setFromAxisAngle(Z_AXIS, 45 * RADIANS),
};
const DOWN = new THREE.Vector3(0, -1, 0);
/** A wrist gives this much to either side; beyond it the handle slides in the hand. */
const WRIST = 0.6;
/** Along the handle from the right hand to the left one. */
const SECOND_HAND = -0.17;
const BALL_REST: Vec = [0.125, 0.03, 0.12];

const turn = (x: number, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const vec = (v: Vec) => new THREE.Vector3(...v);

/** The skeleton as plain joints, to work out where a pose puts everything. */
export class Rig {
  readonly joints = {} as Record<JointName, THREE.Object3D>;
  /** How far the last pose's feet missed their places. */
  miss = 0;

  constructor() {
    for (const name of JOINT_NAMES) {
      const o = new THREE.Object3D();
      const { parent } = JOINTS[name];
      o.position.copy(vec(jointAt(name)));
      if (parent) {
        o.position.sub(vec(jointAt(parent)));
        this.joints[parent].add(o);
      }
      this.joints[name] = o;
    }
  }

  place(name: JointName): THREE.Vector3 {
    this.joints.root.updateMatrixWorld(true);
    return new THREE.Vector3().setFromMatrixPosition(this.joints[name].matrixWorld);
  }

  apply(p: Pose): void {
    const { joints } = this;
    const share = ([x, y, z]: Turn, k: number) => turn(x * k, y * k, z * k);
    const trunk = p.trunk ?? [0, 0, 0];
    joints.root.quaternion.copy(turn(0, p.spin ?? 0));
    joints.hips.position.copy(vec(jointAt('hips'))).add(vec(p.hips ?? [0, 0, 0]));
    joints.hips.quaternion.copy(turn(...(p.pelvis ?? [0, 0, 0]))).multiply(share(trunk, 0.24));
    joints.spine.quaternion.copy(share(trunk, 0.38));
    joints.chest.quaternion.copy(share(trunk, 0.38));
    const head = p.head ?? [0, 0, 0];
    joints.neck.quaternion.copy(share(head, 0.3));
    joints.head.quaternion.copy(share(head, 0.7));
    joints.tails.quaternion.copy(turn(p.tails ?? 0));

    this.setArm('L', p.armL);
    this.setArm('R', p.armR);
    const inHand = p.held + p.armR.bend;
    const wrist = clamp(inHand - Math.PI / 2, -WRIST, WRIST);
    joints.handR.quaternion.copy(this.hanging('R', turn(wrist)));
    joints.gripR.quaternion
      .copy(HANG.R)
      .invert()
      .multiply(turn(inHand - wrist));

    if (p.carry) {
      const [ahead, out, k = 1] = p.carry;
      const free = joints.gripR.quaternion.clone();
      this.setWorldTurn(
        'gripR',
        this.worldTurn('chest')
          .multiply(turn(0, 0, out))
          .multiply(turn(ahead)),
      );
      joints.gripR.quaternion.copy(free.slerp(joints.gripR.quaternion, k));
    }

    const curl = p.curl ?? 0.45;
    // The fingers close toward the palm, about the thumb's direction.
    const close = (angle: number) => new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -angle);
    joints.handL.quaternion.identity();
    joints.fingersL.quaternion.copy(close(curl * 1.25));
    joints.fingertipsL.quaternion.copy(close(curl * 1.35));
    if (p.bothHands) this.holdToo(p.bothHands);

    this.miss = 0;
    if (p.feet) {
      this.setLeg('L', p.feet.L);
      this.setLeg('R', p.feet.R);
    }
  }

  /** A turn of a joint below the shoulder, as if the arm had been modelled hanging down. */
  private hanging(side: 'L' | 'R', q: THREE.Quaternion): THREE.Quaternion {
    return HANG[side].clone().invert().multiply(q).multiply(HANG[side]);
  }

  private setArm(side: 'L' | 'R', { x, z, bend }: ArmPose): void {
    this.joints[`upperArm${side}`].quaternion.copy(turn(x, 0, z)).multiply(HANG[side]);
    this.joints[`foreArm${side}`].quaternion.copy(this.hanging(side, turn(-bend)));
  }

  private worldTurn(name: JointName): THREE.Quaternion {
    this.joints.root.updateMatrixWorld(true);
    return this.joints[name].getWorldQuaternion(new THREE.Quaternion());
  }

  private setWorldTurn(name: JointName, q: THREE.Quaternion): void {
    const { parent } = JOINTS[name];
    this.joints[name].quaternion.copy(
      this.worldTurn(parent as JointName)
        .invert()
        .multiply(q),
    );
  }

  /** Bends the left arm until its palm lies on the handle below the right hand. */
  private holdToo(k: number): void {
    const { joints } = this;
    const names = ['upperArmL', 'foreArmL', 'handL'] as const;
    const free = names.map((n) => joints[n].quaternion.clone());
    const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(this.worldTurn('gripR'));
    const target = this.place('gripR').addScaledVector(axis, SECOND_HAND);
    const shoulder = this.place('upperArmL');
    const upper = jointLength('upperArmL', 'foreArmL');
    const fore = jointLength('foreArmL', 'handL');
    // In the hand: down the arm, toward the palm, toward the thumb.
    const s = Math.SQRT1_2;
    const rest = new THREE.Matrix4().makeBasis(new THREE.Vector3(s, -s, 0), new THREE.Vector3(-s, -s, 0), Z_AXIS);
    const restDown = new THREE.Vector3(s, -s, 0);
    const wrist = target.clone();
    const handTurn = new THREE.Quaternion();
    for (let round = 0; round < 12; round++) {
      const reach = wrist.clone().sub(shoulder);
      const length = clamp(reach.length(), 0.05, (upper + fore) * 0.998);
      reach.normalize();
      const out = new THREE.Vector3(0.7, -1, -0.2).applyQuaternion(this.worldTurn('chest'));
      out.addScaledVector(reach, -out.dot(reach)).normalize();
      const cos = clamp((upper ** 2 + length ** 2 - fore ** 2) / (2 * upper * length), -1, 1);
      const elbow = shoulder
        .clone()
        .addScaledVector(reach, upper * cos)
        .addScaledVector(out, upper * Math.sqrt(1 - cos * cos));
      const end = shoulder.clone().addScaledVector(reach, length);
      const aim = (name: JointName, from: THREE.Vector3, to: THREE.Vector3) => {
        const now = restDown.clone().applyQuaternion(this.worldTurn(name));
        const want = to.clone().sub(from).normalize();
        this.setWorldTurn(name, new THREE.Quaternion().setFromUnitVectors(now, want).multiply(this.worldTurn(name)));
      };
      aim('upperArmL', shoulder, elbow);
      aim('foreArmL', elbow, end);
      const down = end.clone().sub(elbow);
      down.addScaledVector(axis, -down.dot(axis)).normalize();
      // The thumb points up the handle, as a batter's does.
      const palm = axis.clone().cross(down).normalize();
      handTurn.setFromRotationMatrix(new THREE.Matrix4().makeBasis(down, palm, axis).multiply(rest.clone().invert()));
      wrist.copy(target).addScaledVector(down, -0.085).addScaledVector(palm, -0.058);
    }
    this.setWorldTurn('handL', handTurn);
    names.forEach((n, i) => joints[n].quaternion.copy(free[i].slerp(joints[n].quaternion, k)));
  }

  private setLeg(side: 'L' | 'R', { ball, pitch, yaw = 0 }: FootPose): void {
    const footTurn = turn(0, yaw).multiply(turn(pitch));
    const mirror = side === 'L' ? 1 : -1;
    const rest = vec(jointAt('footL')).sub(vec(BALL_REST));
    const ankle = vec([ball[0], ball[1] + BALL_REST[1], ball[2]]).add(rest.applyQuaternion(footTurn));
    const hip = this.place(`thigh${side}`);
    const upper = jointLength('thighL', 'shinL');
    const lower = jointLength('shinL', 'footL');
    const reach = ankle.clone().sub(hip);
    const wanted = reach.length();
    const length = Math.min(wanted, (upper + lower) * 0.997);
    // In the air nobody sees it.
    if (ball[1] < 0.001) this.miss = Math.max(this.miss, wanted - length);
    reach.normalize();
    // Knees go ahead, and a little the way the toes point.
    const ahead = new THREE.Vector3(Math.sin(yaw * 0.6) + mirror * 0.08, 0, Math.cos(yaw * 0.6));
    const right = ahead.clone().cross(reach).normalize();
    const cos = clamp((upper ** 2 + length ** 2 - lower ** 2) / (2 * upper * length), -1, 1);
    const lift = Math.acos(cos);
    const cosKnee = clamp((upper ** 2 + lower ** 2 - length ** 2) / (2 * upper * lower), -1, 1);
    // The leg's own axes: x across, -y down the leg.
    const front = right.clone().cross(reach.clone().negate());
    const base = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(right, reach.clone().negate(), front),
    );
    if (DOWN.clone().applyQuaternion(base).dot(reach) < 0.99) throw new Error('The leg is turned the wrong way.');
    const thigh = base.multiply(turn(-lift));
    this.setWorldTurn(`thigh${side}`, thigh);
    this.joints[`shin${side}`].quaternion.copy(turn(Math.PI - Math.acos(cosKnee)));
    this.setWorldTurn(`foot${side}`, this.worldTurn('root').multiply(footTurn));
  }
}

const jointLength = (a: JointName, b: JointName) => vec(jointAt(a)).distanceTo(vec(jointAt(b)));
