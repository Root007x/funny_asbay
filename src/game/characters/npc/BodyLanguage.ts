import * as THREE from 'three';
import { clamp, lerp } from '../../core/math';
import { GESTURE_NAMES, GESTURES, type ArmPose, type Gesture, type GestureName, type Turn } from './gestures';

/** The joints it moves. The legs and hips stay as the clip has them, or the feet would slide. */
const LIMBS = ['spine', 'chest', 'neck', 'head', 'upperArmL', 'foreArmL', 'upperArmR', 'foreArmR'] as const;
type LimbName = (typeof LIMBS)[number];

interface Limb {
  joint: THREE.Object3D;
  /** Its turn without anything laid over it, and with. */
  clean: THREE.Quaternion;
  laid: THREE.Quaternion;
  /** The clip's turn of the last step of a gesture, or null before the first. */
  before: THREE.Quaternion | null;
}

/** How the body holds itself. All angles in radians; 0 is not at all. */
export interface BodyManner {
  /** How deep they breathe, and how many breaths a second. */
  breath: number;
  breathRate: number;
  /** Slowly to and fro. */
  sway: number;
  /** Trembles. */
  shiver: number;
  /** Leans over, positive toward the figure's right. */
  lean: number;
}

interface Look {
  yaw: number;
  pitch: number;
  tilt: number;
}

/** A neck turns this far. */
const NECK = 1.25;
/** How much of a look the trunk turns along with the head. */
const TRUNK_SHARE = 0.18;
/** How much of the clip's own head movement a look replaces. */
const HOLD = 0.88;
/** How fast looks and leaning follow, in shares a second. */
const LOOK_RATE = 9;
const LEAN_RATE = 6;
/** Seconds in which a gesture that is broken off goes away. */
const LEAVE = 0.18;

const Z_AXIS = new THREE.Vector3(0, 0, 1);
/** The arms are modelled 45 degrees out. This is from there to hanging straight down, for the left one. */
const HANG = new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -Math.PI / 4);
const euler = new THREE.Euler();
const turned = (q: THREE.Quaternion, x: number, y: number, z: number) => q.setFromEuler(euler.set(x, y, z));

interface ArmTurns {
  upper: THREE.Quaternion;
  fore: THREE.Quaternion;
}
/** The turns of the joints for an arm pose, as tools/character/rig.ts works them out for the clips. */
function armTurns([x, out, bend, twist = 0]: ArmPose, side: 1 | -1): ArmTurns {
  const hang = side === 1 ? HANG : HANG.clone().invert();
  const upper = turned(new THREE.Quaternion(), x, 0, side * out);
  upper.multiply(turned(new THREE.Quaternion(), 0, -side * twist, 0)).multiply(hang);
  const elbow = turned(new THREE.Quaternion(), -bend, 0, 0);
  return { upper, fore: hang.clone().invert().multiply(elbow).multiply(hang) };
}

/**
 * Turns a joint part of the way to another turn, always round the same side. The short way, which slerp takes, changes
 * sides when the two are half a turn apart and the clip moves on, and the arm would jump across.
 */
function lead(limb: Limb, to: THREE.Quaternion, share: number): void {
  const { quaternion } = limb.joint;
  // The same turn can be written with either sign. The first step chooses the short way, and the others keep to it.
  if (quaternion.dot(limb.before ?? to) < 0) quaternion.set(-quaternion.x, -quaternion.y, -quaternion.z, -quaternion.w);
  (limb.before ??= new THREE.Quaternion()).copy(quaternion);
  const angle = Math.acos(clamp(quaternion.dot(to), -1, 1));
  const sine = Math.sin(angle);
  // The same turn already, or a whole turn apart, which is the same too.
  if (sine < 1e-3) return;
  const [a, b] = [Math.sin((1 - share) * angle) / sine, Math.sin(share * angle) / sine];
  const { x, y, z, w } = quaternion;
  quaternion.set(x * a + to.x * b, y * a + to.y * b, z * a + to.z * b, w * a + to.w * b).normalize();
}

interface Frame {
  at: number;
  head: Turn;
  trunk: Turn;
  arms: readonly [left: ArmTurns | null, right: ArmTurns | null];
}
const STILL: Turn = [0, 0, 0];
/** Writes the turns of an arm so that each follows from the one before without a change of sign. */
function align(frames: readonly Frame[]): readonly Frame[] {
  for (const side of [0, 1])
    frames
      .flatMap(({ arms }) => arms[side] ?? [])
      .forEach((arm, i, all) => {
        for (const part of ['upper', 'fore'] as const) {
          const q = arm[part];
          if (i && q.dot(all[i - 1][part]) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        }
      });
  return frames;
}
/** Worked out once for everybody. */
const FRAMES = new Map<GestureName, readonly Frame[]>(
  GESTURE_NAMES.map((name) => [
    name,
    align(
      (GESTURES[name] as Gesture).poses.map(([at, { head = STILL, trunk = STILL, left, right }]) => {
        return { at, head, trunk, arms: [left ? armTurns(left, 1) : null, right ? armTurns(right, -1) : null] };
      }),
    ),
  ]),
);

const offset = new THREE.Quaternion();
const wanted = new THREE.Quaternion();
/** What the trunk and the head are turned by in this step. */
const trunk = [0, 0, 0];
const head = [0, 0, 0];

/**
 * What a body does besides its clip: breathes, sways, trembles, leans, looks somewhere and makes gestures. It is laid
 * over the pose that the clip gave, after PoseBlend, and taken off again before the clip moves on, so nothing adds up
 * and the two never fight. It decides nothing. A joint that the model lacks is left out.
 */
export class BodyLanguage {
  /** Nothing, until somebody says how. */
  readonly manner: BodyManner = { breath: 0, breathRate: 0.3, sway: 0, shiver: 0, lean: 0 };
  /** The joints that this body does not have. */
  readonly lacks: readonly LimbName[];

  private readonly limbs: Partial<Record<LimbName, Limb>> = {};
  private readonly all: Limb[] = [];
  private clock = 0;
  /** Counts breaths. Of its own, so that a change of the rate does not make the chest jump. */
  private breaths = 0;
  private lean = 0;
  /** Where they look, and where the head has got to on its way there. */
  private lookTo: Look | null = null;
  private readonly gaze: Look = { yaw: 0, pitch: 0, tilt: 0 };
  private share = 0;
  private act: GestureName | null = null;
  private passed = 0;
  /** What is left of a gesture that was broken off, 1 while it goes on. */
  private left = 1;
  private leaving = false;

  constructor(root: THREE.Object3D) {
    root.traverse((joint) => {
      const name = LIMBS.find((limb) => limb === joint.name);
      if (!name || !(joint instanceof THREE.Bone)) return;
      const limb = { joint, clean: joint.quaternion.clone(), laid: joint.quaternion.clone(), before: null };
      this.limbs[name] = limb;
      this.all.push(limb);
    });
    this.lacks = LIMBS.filter((name) => !this.limbs[name]);
  }

  /** The gesture they are making, or null. */
  get gesture(): GestureName | null {
    return this.act;
  }

  /** Whether they look somewhere of their own accord. */
  get looking(): boolean {
    return this.lookTo !== null;
  }

  /** Turns the head: yaw to the figure's left, pitch down, tilt toward the right shoulder. null gives it back to the clip. */
  look(yaw: number | null, pitch = 0, tilt = 0): void {
    if (yaw === null) {
      this.lookTo = null;
      return;
    }
    this.lookTo ??= { yaw, pitch, tilt };
    Object.assign(this.lookTo, { yaw: clamp(yaw, -NECK, NECK), pitch, tilt });
  }

  /** Makes a gesture. False, and nothing happens, while they make another. */
  perform(name: GestureName): boolean {
    if (this.act) return false;
    this.act = name;
    this.passed = 0;
    this.left = 1;
    this.leaving = false;
    for (const limb of this.all) limb.before = null;
    return true;
  }

  /** Breaks off a gesture and a look, without haste. */
  settle(): void {
    this.lookTo = null;
    this.leaving = true;
  }

  /** The body as the clip has it. */
  lift(): void {
    for (const { joint, clean } of this.all) joint.quaternion.copy(clean);
  }

  /** And back again as it was shown last. */
  lay(): void {
    for (const { joint, laid } of this.all) joint.quaternion.copy(laid);
  }

  /** Call it when the clip has moved on and the joints stand as it wants them. */
  update(dt: number): void {
    const { all, limbs } = this;
    for (const { joint, clean } of all) clean.copy(joint.quaternion);
    this.hold(dt);
    this.gesticulate(dt);
    this.tip(limbs.spine, trunk, 0.45);
    this.tip(limbs.chest, trunk, 0.55);
    this.tip(limbs.neck, head, 0.3);
    this.tip(limbs.head, head, 0.7);
    this.face(dt);
    for (const { joint, laid } of all) laid.copy(joint.quaternion);
  }

  // ---- Private

  /** Breathing, swaying, trembling and leaning. */
  private hold(dt: number): void {
    const { breath, breathRate, sway, shiver, lean } = this.manner;
    this.clock += dt;
    this.breaths += dt * breathRate;
    this.lean += (lean - this.lean) * (1 - Math.exp(-LEAN_RATE * dt));
    const { clock } = this;
    const chest = Math.sin(this.breaths * Math.PI * 2) * breath;
    const slow = (Math.sin(clock * 0.9) + 0.6 * Math.sin(clock * 0.53 + 1)) * sway;
    const tremble = (Math.sin(clock * 53) + Math.sin(clock * 71 + 2)) * 0.5 * shiver;
    trunk[0] = -chest;
    trunk[1] = tremble * 0.6;
    trunk[2] = slow + this.lean;
    // The head stays nearly level.
    head[0] = chest * 0.7;
    head[1] = tremble;
    head[2] = -slow * 0.5 - this.lean * 0.6;
  }

  private gesticulate(dt: number): void {
    const { act } = this;
    if (!act) return;
    this.passed += dt;
    if (this.leaving) this.left -= dt / LEAVE;
    if (this.passed >= GESTURES[act].seconds || this.left <= 0) {
      this.act = null;
      return;
    }
    const frames = FRAMES.get(act)!;
    let i = 1;
    while (i < frames.length - 1 && frames[i].at < this.passed) i++;
    const [a, b] = [frames[i - 1], frames[i]];
    const t = clamp((this.passed - a.at) / (b.at - a.at), 0, 1);
    const k = t * t * (3 - 2 * t);
    for (let axis = 0; axis < 3; axis++) {
      trunk[axis] += lerp(a.trunk[axis], b.trunk[axis], k) * this.left;
      head[axis] += lerp(a.head[axis], b.head[axis], k) * this.left;
    }
    this.raise(this.limbs.upperArmL, this.limbs.foreArmL, a.arms[0], b.arms[0], k);
    this.raise(this.limbs.upperArmR, this.limbs.foreArmR, a.arms[1], b.arms[1], k);
  }

  /** Takes an arm from the clip, over from one pose to the next, and gives it back. */
  private raise(up: Limb | undefined, down: Limb | undefined, a: ArmTurns | null, b: ArmTurns | null, k: number): void {
    const [from, to] = [a ?? b, b ?? a];
    if (!from || !to) return;
    const share = (a ? (b ? 1 : 1 - k) : k) * this.left;
    if (up) lead(up, wanted.slerpQuaternions(from.upper, to.upper, k), share);
    if (down) lead(down, wanted.slerpQuaternions(from.fore, to.fore, k), share);
  }

  private tip(limb: Limb | undefined, [x, y, z]: readonly number[], share: number): void {
    limb?.joint.quaternion.premultiply(turned(offset, x * share, y * share, z * share));
  }

  /** Turns the head, and the trunk a little, to where they look. */
  private face(dt: number): void {
    const { lookTo, limbs, gaze } = this;
    const k = 1 - Math.exp(-LOOK_RATE * dt);
    if (lookTo) {
      // From where the head is when they begin.
      if (this.share < 0.01) gaze.yaw = gaze.pitch = gaze.tilt = 0;
      gaze.yaw += (lookTo.yaw - gaze.yaw) * k;
      gaze.pitch += (lookTo.pitch - gaze.pitch) * k;
      gaze.tilt += (lookTo.tilt - gaze.tilt) * k;
    }
    this.share += ((lookTo ? 1 : 0) - this.share) * k;
    if (this.share < 1e-4) {
      this.share = 0;
      return;
    }
    const { share } = this;
    const { yaw, pitch, tilt } = gaze;
    const own = yaw * (1 - TRUNK_SHARE);
    limbs.chest?.joint.quaternion.premultiply(turned(offset, 0, yaw * TRUNK_SHARE * share, 0));
    limbs.neck?.joint.quaternion.slerp(turned(wanted, pitch * 0.3, own * 0.3, tilt * 0.3), share * HOLD);
    limbs.head?.joint.quaternion.slerp(turned(wanted, pitch * 0.7, own * 0.7, tilt * 0.7 + head[2]), share * HOLD);
  }
}
