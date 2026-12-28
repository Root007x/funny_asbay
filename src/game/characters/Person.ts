import * as THREE from 'three';
import { CAST, type CastMember, type CharacterKind } from './cast';
import { CLIPS, type ClipName } from './clips';
import { FACES, type Face, type Mood } from './faces';
import { figureGeometry } from './figureGeometry';
import { ghostPlayer, ghostRunner, inkMat, skinMat } from './materials';

/** An overlay outweighs the body's own clip by this much, which all but replaces it. */
const OVERLAY_WEIGHT = 40;
/** Room above the head for a horn or a wave of hair. */
const HEADROOM: Partial<Record<CharacterKind, number>> = { mic: 1.75, selfie: 1.4 };

interface Eye {
  group: THREE.Group;
  pupil: THREE.Mesh;
  brow: THREE.Mesh;
  side: number;
  browY: number;
}

/** One cartoon person: root stands on the ground facing +z; play(name) blends to a clip. */
export class Person {
  readonly root = new THREE.Group();
  readonly ghost: THREE.Mesh;
  /** Where a speech bubble may sit. */
  readonly height: number;
  /** The clip the whole body is playing, or '' at rest. */
  now: ClipName | '' = '';
  /** Where the pupils look, -1 to 1. */
  lookX = 0;

  /** What the player swings; its bristles are along +y. */
  readonly broom: THREE.Object3D | null = null;

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<ClipName, THREE.AnimationAction>();
  private readonly eyes: Eye[];
  private readonly mouth: THREE.Mesh;
  private face: number[] = [...FACES.calm];
  private want: Face = FACES.calm;
  private blink = 1;
  private over: { action: THREE.AnimationAction; left: number } | null = null;

  constructor(
    readonly kind: CharacterKind,
    shadows: boolean,
  ) {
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

    const tilt = joint('tilt', this.root);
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

    this.eyes = [1, -1].map((side) => {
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
    this.mouth = skin(g.mouth, head, { ink: false, shadow: false });
    this.mouth.position.set(0, s.mouthY, s.eyeZ + 0.07);

    if (g.broom) {
      const broom = joint('broom', armR, 0, -0.53, 0.02);
      broom.rotation.x = 0.5;
      skin(g.broom, broom);
      this.broom = broom;
    }

    this.ghost = new THREE.Mesh(g.ghost, kind === 'player' ? ghostPlayer : ghostRunner);
    this.ghost.renderOrder = 1;
    this.ghost.visible = false;
    this.root.add(this.ghost);
    this.height = cast.leg + s.neck + (HEADROOM[kind] ?? 1.1);
    this.mixer = new THREE.AnimationMixer(this.root);
  }

  action(name: ClipName): THREE.AnimationAction {
    let action = this.actions.get(name);
    if (!action) {
      action = this.mixer.clipAction(CLIPS[name]);
      this.actions.set(name, action);
    }
    return action;
  }

  /** Blends the whole body to a clip. */
  play(name: ClipName, fade = 0.12, once = false): void {
    const action = this.action(name);
    action.timeScale = 1;
    if (this.now === name && !once) return;
    if (this.now && this.now !== name) this.action(this.now).fadeOut(fade);
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.setEffectiveWeight(1);
    if (fade && this.now) action.fadeIn(fade);
    action.play();
    this.now = name;
  }

  /**
   * Lays a clip over whatever the body is doing, stretched to last `seconds`. After that it goes, holds its last
   * pose, or starts over; the latter two until another overlay or endOverlay().
   */
  overlay(name: ClipName, seconds: number, after: 'go' | 'hold' | 'repeat' = 'go'): void {
    this.over?.action.stop();
    const action = this.action(name);
    action.reset();
    action.setLoop(after === 'repeat' ? THREE.LoopRepeat : THREE.LoopOnce, after === 'repeat' ? Infinity : 1);
    action.clampWhenFinished = true;
    action.timeScale = CLIPS[name].duration / seconds;
    action.setEffectiveWeight(OVERLAY_WEIGHT);
    action.play();
    this.over = { action, left: after === 'go' ? seconds : Infinity };
  }

  /** only: leaves other clips alone. */
  endOverlay(only?: readonly ClipName[]): void {
    if (only && !only.some((name) => this.actions.get(name) === this.over?.action)) return;
    this.over?.action.stop();
    this.over = null;
  }

  mood(name: Mood): void {
    this.want = FACES[name];
  }

  get currentMood(): Mood | undefined {
    return (Object.keys(FACES) as Mood[]).find((name) => FACES[name] === this.want);
  }

  /** Ready for a new part after being borrowed from the pool. */
  refresh(): void {
    this.mixer.stopAllAction();
    this.now = '';
    this.over = null;
    this.root.visible = true;
    this.root.scale.setScalar(1);
    this.face = [...FACES.calm];
    this.lookX = 0;
    this.ghost.visible = false;
  }

  update(dt: number): void {
    if (this.over) {
      this.over.left -= dt;
      if (this.over.left <= 0) this.endOverlay();
    }
    this.mixer.update(dt);

    const { face, want } = this;
    const k = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < face.length; i++) face[i] += (want[i] - face[i]) * k;
    const [eye, pupil, mouthW, mouthH, lift, tilt] = face;

    this.blink -= dt;
    const lid = this.blink < 0.1 && want[0] < 1.3 ? 0.12 : 1;
    if (this.blink < 0) this.blink = 1.5 + ((((this.root.position.x * 7.3) % 2) + 2) % 2);
    for (const e of this.eyes) {
      e.group.scale.set(eye, eye * lid, eye);
      e.pupil.scale.setScalar(pupil);
      e.pupil.position.x = this.lookX * 0.05;
      e.brow.position.y = e.browY + lift + (eye - 1) * 0.16;
      e.brow.rotation.z = e.side * tilt;
    }
    this.mouth.scale.set(mouthW, mouthH, 1);
  }
}
