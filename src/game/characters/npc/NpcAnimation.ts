import * as THREE from 'three';
import type { Model } from '../../assets/ModelLoader';
import { Animator } from '../Animator';
import { BodyLanguage } from './BodyLanguage';
import { PoseBlend } from './PoseBlend';
import type { NpcClip, NpcState } from './types';

/** The clip that shows each state. */
export const CLIP_OF: Readonly<Record<NpcState, NpcClip>> = {
  IDLE: 'idle',
  WALK: 'walk',
  RUN: 'run',
  PANIC: 'panic',
  LOOK_BACK: 'lookBack',
  REACTION: 'reaction',
  HIDE: 'hide',
};
export const NPC_STATES = Object.keys(CLIP_OF) as readonly NpcState[];

/** These are the same steps with other arms and heads, so one goes over into another without missing a beat. */
const SAME_STEPS: readonly NpcState[] = ['RUN', 'PANIC', 'LOOK_BACK'];
/** The moods move these. */
const FACE = /^(eye|pupil|brow|mouth)/;
/** Seconds to go over to another state. */
const FADE = 0.2;

/** What the clips of a file say about themselves. */
const notesOf = (clip: THREE.AnimationClip) => clip.userData as { loop?: boolean; speed?: number };

/**
 * Shows the states of a street character with the clips of its model. It decides nothing: whoever has a mind for the
 * character says which state it is in, and how fast it moves.
 */
export class NpcAnimation {
  /** The states this model has a clip for. */
  readonly available: readonly NpcState[];
  /** What they do besides the clip. */
  readonly body: BodyLanguage;
  /** How fast the clips play that stay in their place, over and over; 1 as they were drawn. */
  readonly tempo: Partial<Record<NpcState, number>> = {};

  private readonly animator: Animator<NpcClip>;
  private readonly blend: PoseBlend;
  private shown: NpcState | null = null;
  /** What to go on with after a clip that plays once. */
  private before: NpcState | null = null;
  /** The same, if somebody said what. */
  private then: NpcState | null = null;
  /** Seconds left of a clip that plays once. */
  private left = Infinity;
  private speed: number | null = null;

  /** stride: how long the legs are, compared with the model's. */
  constructor(
    root: THREE.Object3D,
    private readonly clips: Model['clips'],
    private readonly stride = 1,
  ) {
    this.animator = new Animator<NpcClip>(root, (name) => clips.get(name));
    const joints: THREE.Object3D[] = [];
    root.traverse((o) => o instanceof THREE.Bone && !FACE.test(o.name) && joints.push(o));
    this.blend = new PoseBlend(joints);
    this.body = new BodyLanguage(root);
    this.available = NPC_STATES.filter((state) => clips.has(CLIP_OF[state]));
  }

  /** The state that shows now, or null before the first. */
  get state(): NpcState | null {
    return this.shown;
  }

  /** How fast the clip plays now, 1 as it was drawn. */
  get playback(): number {
    return this.shown ? this.animator.action(CLIP_OF[this.shown]).timeScale : 0;
  }

  /**
   * Changes to a state. False, and nothing changes, if the model has no clip for it. A REACTION plays once and goes
   * back to the state before, or to `then`; asked for again, it starts over.
   */
  enter(state: NpcState, fade = FADE, then: NpcState | null = null): boolean {
    const clip = this.clips.get(CLIP_OF[state]);
    if (!clip) return false;
    const once = notesOf(clip).loop === false;
    if (state === this.shown && !once) return true;
    const { animator, shown } = this;
    const from = shown && animator.action(CLIP_OF[shown]);
    const share = from ? from.time / from.getClip().duration : 0;
    if (once) {
      if (state !== shown) this.before = shown;
      this.then = then;
      this.left = clip.duration - fade;
    } else this.left = Infinity;
    // What the body does besides is no part of the difference between the two clips.
    this.body.lift();
    this.blend.begin(shown ? fade : 0);
    this.body.lay();
    animator.play(CLIP_OF[state], 0, once);
    if (shown && SAME_STEPS.includes(shown) && SAME_STEPS.includes(state))
      animator.action(CLIP_OF[state]).time = share * clip.duration;
    this.shown = state;
    this.keepPace();
    return true;
  }

  /** Units a second for which the clip of a state is drawn, or 0 for one that stays in its place. */
  speedOf(state: NpcState): number {
    const clip = this.clips.get(CLIP_OF[state]);
    return ((clip && notesOf(clip).speed) ?? 0) * this.stride;
  }

  /** Seconds that the clip of a state shows, or 0 without one. One that plays once gives way just before its end. */
  lengthOf(state: NpcState): number {
    const clip = this.clips.get(CLIP_OF[state]);
    if (!clip) return 0;
    return notesOf(clip).loop === false ? clip.duration - FADE : clip.duration;
  }

  /** Lets the steps keep time with the ground. speed: units a second, or null for the pace the clips are drawn in. */
  moveAt(speed: number | null): void {
    this.speed = speed;
    this.keepPace();
  }

  update(dt: number): void {
    this.left -= dt;
    if (this.left <= 0) this.enter(this.then ?? this.before ?? 'IDLE');
    this.blend.undo();
    this.animator.update(dt);
    this.blend.apply(dt);
    this.body.update(dt);
  }

  dispose(): void {
    this.animator.dispose();
    this.shown = null;
  }

  private keepPace(): void {
    const { shown, speed } = this;
    if (!shown) return;
    const drawn = this.speedOf(shown);
    const own = this.left === Infinity ? (this.tempo[shown] ?? 1) : 1;
    this.animator.action(CLIP_OF[shown]).timeScale = drawn && speed !== null ? speed / drawn : own;
  }
}
