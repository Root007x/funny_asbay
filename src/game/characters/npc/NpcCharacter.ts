import * as THREE from 'three';
import type { Model } from '../../assets/ModelLoader';
import { Expression } from '../Expression';
import { modelBody, type ModelBody } from '../modelBody';
import type { BodyLanguage } from './BodyLanguage';
import { MOOD_OF, NPC_EXPRESSIONS, NPC_FACES, type NpcExpression } from './faces';
import { NpcAnimation } from './NpcAnimation';
import type { Look } from './NpcLooks';
import type { NpcAppearance, NpcDefinition, NpcMood, NpcState } from './types';

/**
 * Round everything any clip does, seen from between the feet. Working out the true bounds would mean moving every
 * point of the body in every frame.
 */
export const REACH = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 2.1);

/**
 * One street character: root stands on the ground and faces +z. It has its own joints, face and movements; shapes,
 * clips and materials are shared. NpcAssets makes them, and takes them back. It has no will of its own.
 */
export class NpcCharacter {
  readonly root = new THREE.Group();
  readonly animation: NpcAnimation;
  /** Where the top of the head is, for a name or a speech bubble. */
  readonly height: number;
  /** Keeps a face whatever happens, until told null. */
  mood: NpcMood | null = null;
  /** What they show for the moment, instead of the face that goes with their state. null: nothing in particular. */
  expression: NpcExpression | null = null;

  private readonly figure: ModelBody;
  private readonly features: Expression;

  constructor(
    readonly definition: NpcDefinition,
    readonly appearance: NpcAppearance,
    /** The shapes it wears. They belong to NpcAssets. */
    readonly look: Look,
    model: Model,
    shadows: boolean,
  ) {
    const figure = (this.figure = modelBody(model, shadows));
    const { body, face, outline } = figure;
    // One set of joints moves both, so it is sent to the graphics card once.
    face.bind(body.skeleton, face.bindMatrix);
    body.geometry = outline.geometry = look.body;
    face.geometry = look.face;
    for (const mesh of [body, face, outline]) mesh.boundingSphere = REACH;

    const { scale } = definition;
    const { height, width, head } = appearance.proportions;
    // Above the joints and on a joint that no clip scales, so the clips fit every size.
    figure.root.scale.set(width, height, width).multiplyScalar(scale);
    figure.find('head').scale.setScalar(head);
    this.height = definition.height * scale * height * (1 + (head - 1) * 0.35);

    this.root.name = definition.id;
    this.root.add(figure.root);
    this.animation = new NpcAnimation(figure.root, model.clips, scale * width);
    this.features = new Expression(NPC_FACES[appearance.mood]);
    // At once, so that nobody ever sees it in the pose it was modelled in.
    this.enter('IDLE', 0);
    this.animation.update(0);
  }

  get state(): NpcState | null {
    return this.animation.state;
  }

  /** What they do with head, trunk and arms besides the clip. */
  get body(): BodyLanguage {
    return this.animation.body;
  }

  /** The face they make, or are about to. */
  get face(): NpcMood {
    const { mood, expression, animation, appearance } = this;
    if (mood) return mood;
    if (expression) return NPC_EXPRESSIONS[expression].mood;
    return (animation.state && MOOD_OF[animation.state]) ?? appearance.mood;
  }

  /**
   * Shows a state, with the face that goes with it. False if the model has no clip for it. then: what follows a clip
   * that plays once, instead of what was before it.
   */
  enter(state: NpcState, fade?: number, then?: NpcState): boolean {
    return this.animation.enter(state, fade, then);
  }

  /** Where the pupils look, -1 to 1. */
  set lookX(x: number) {
    this.features.lookX = x;
  }

  /** Whether it has its dark edge. From afar nobody misses it, and without it half the triangles are saved. */
  get outlined(): boolean {
    return this.figure.outline.visible;
  }
  set outlined(on: boolean) {
    this.figure.outline.visible = on;
  }

  update(dt: number): void {
    const { animation, features, root } = this;
    animation.update(dt);
    features.want = NPC_FACES[this.face];
    features.update(dt, this.figure, root.position.x + root.position.z);
  }

  /** Frees what only this one uses. Call NpcAssets.release() instead: it also gives back the shapes. */
  dispose(): void {
    this.animation.dispose();
    this.figure.dispose();
    this.root.removeFromParent();
  }
}
