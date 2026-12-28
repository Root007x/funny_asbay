import * as THREE from 'three';
import { Animator, type OverlayOptions } from './Animator';
import type { CharacterKind } from './cast';
import type { ClipName } from './clips';
import { FACES, type Face, type Mood } from './faces';
import type { Figure } from './Figure';

/** One cartoon person: root stands on the ground facing +z; play(name) blends to a clip. Their looks can be changed. */
export class Person {
  readonly root = new THREE.Group();
  /** Where the pupils look, -1 to 1. */
  lookX = 0;

  private animator: Animator;
  private face: number[] = [...FACES.calm];
  private want: Face = FACES.calm;
  private blink = 1;

  constructor(
    readonly kind: CharacterKind,
    private figure: Figure,
  ) {
    this.root.add(figure.root);
    this.animator = new Animator(figure.root, figure.clips);
  }

  /** The clip the whole body is playing, or '' at rest. */
  get now(): ClipName | '' {
    return this.animator.now;
  }
  get ghost(): THREE.Mesh {
    return this.figure.ghost;
  }
  /** Where a speech bubble may sit. */
  get height(): number {
    return this.figure.height;
  }
  /** What the player swings; its bristles are along +y. */
  get broom(): THREE.Object3D | null {
    return this.figure.broom;
  }
  /** Whether a clip laid over the body may move the legs, or leaves them to the one underneath. */
  set legs(free: boolean) {
    this.animator.legs = free;
  }
  /** The clip laid over the body, or ''. */
  get overlaid(): ClipName | '' {
    return this.animator.overlaid;
  }

  /** Keeps the shapes out of the picture, wherever the person stands, until they get other looks. */
  set hidden(hidden: boolean) {
    this.figure.root.visible = !hidden;
  }

  /** Takes on other looks, in the middle of whatever the body is doing. */
  wear(figure: Figure): void {
    const { figure: old, animator } = this;
    figure.ghost.visible = old.ghost.visible;
    this.figure = figure;
    this.animator = new Animator(figure.root, figure.clips);
    this.animator.resume(animator);
    this.root.remove(old.root);
    this.root.add(figure.root);
    animator.dispose();
    old.dispose();
    this.showFace();
  }

  dispose(): void {
    this.animator.dispose();
    this.figure.dispose();
  }

  action(name: ClipName): THREE.AnimationAction {
    return this.animator.action(name);
  }

  /** Seconds a clip takes as it was drawn. */
  duration(name: ClipName): number {
    return this.animator.duration(name);
  }

  play(name: ClipName, fade?: number, once?: boolean): void {
    this.animator.play(name, fade, once);
  }

  /** Lays a clip over whatever the body is doing, stretched to last `seconds`. */
  overlay(name: ClipName, seconds: number, { after, fade }: OverlayOptions = {}): void {
    this.animator.overlay(name, seconds, { after, fade: this.figure.blends ? fade : 0 });
  }

  endOverlay(only?: readonly ClipName[]): void {
    this.animator.endOverlay(only);
  }

  mood(name: Mood): void {
    this.want = FACES[name];
  }

  get currentMood(): Mood | undefined {
    return (Object.keys(FACES) as Mood[]).find((name) => FACES[name] === this.want);
  }

  /** Ready for a new part after being borrowed from the pool. */
  refresh(): void {
    this.animator.stop();
    this.root.visible = true;
    this.root.scale.setScalar(1);
    this.face = [...FACES.calm];
    this.lookX = 0;
    this.ghost.visible = false;
  }

  update(dt: number): void {
    this.animator.update(dt);
    const { face, want } = this;
    const k = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < face.length; i++) face[i] += (want[i] - face[i]) * k;
    this.blink -= dt;
    this.showFace();
    if (this.blink < 0) this.blink = 1.5 + ((((this.root.position.x * 7.3) % 2) + 2) % 2);
  }

  private showFace(): void {
    const [eye, pupil, mouthW, mouthH, lift, tilt] = this.face;
    const lid = this.blink < 0.1 && this.want[0] < 1.3 ? 0.12 : 1;
    for (const e of this.figure.eyes) {
      e.group.scale.set(eye, eye * lid, eye);
      e.pupil.scale.setScalar(pupil);
      e.pupil.position.x = this.lookX * 0.05;
      e.brow.position.y = e.browY + lift + (eye - 1) * 0.16;
      e.brow.rotation.z = e.side * tilt;
    }
    this.figure.mouth.scale.set(mouthW, mouthH, 1);
  }
}
