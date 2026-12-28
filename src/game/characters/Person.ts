import * as THREE from 'three';
import { Animator, type OverlayOptions } from './Animator';
import type { CharacterKind } from './cast';
import type { ClipName } from './clips';
import { Expression } from './Expression';
import { FACES, type Mood } from './faces';
import type { Figure } from './Figure';

/** One cartoon person: root stands on the ground facing +z; play(name) blends to a clip. Their looks can be changed. */
export class Person {
  readonly root = new THREE.Group();

  private animator: Animator;
  private readonly face = new Expression(FACES.calm);

  constructor(
    readonly kind: CharacterKind,
    private figure: Figure,
  ) {
    this.root.add(figure.root);
    this.animator = new Animator(figure.root, figure.clips);
  }

  /** Where the pupils look, -1 to 1. */
  get lookX(): number {
    return this.face.lookX;
  }
  set lookX(x: number) {
    this.face.lookX = x;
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
    this.face.show(figure);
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
    this.face.want = FACES[name];
  }

  get currentMood(): Mood | undefined {
    return (Object.keys(FACES) as Mood[]).find((name) => FACES[name] === this.face.want);
  }

  /** Ready for a new part after being borrowed from the pool. */
  refresh(): void {
    this.animator.stop();
    this.root.visible = true;
    this.root.scale.setScalar(1);
    this.face.rest();
    this.ghost.visible = false;
  }

  update(dt: number): void {
    this.animator.update(dt);
    this.face.update(dt, this.figure, this.root.position.x);
  }
}
