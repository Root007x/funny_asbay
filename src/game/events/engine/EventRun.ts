import * as THREE from 'three';
import type { ActionSound } from '../../audio/actionSounds';
import type { CharacterKind } from '../../characters/cast';
import type { ClipName } from '../../characters/clips';
import type { Mood } from '../../characters/faces';
import type { Tune } from '../../config/tuning';
import { markPrevious } from '../../core/math';
import type { Speaker } from '../../effects/SpeechBubbles';
import type { Solid } from '../../world/types';
import type { Prop, PropName } from '../props/types';
import type { AnyEventDefinition, EventActor, EventId } from '../types';
import type { DialogueManager } from './DialogueManager';
import type { EventStateMachine } from './EventStateMachine';
import type { EventWorld } from './EventWorld';

/** Seconds a won or lost event stays to be enjoyed. */
export const OUTRO_SECONDS = 3.2;
/** Seconds the leaving things take to shrink away. */
const SHRINK_SECONDS = 0.35;

interface PlacedProp {
  prop: Prop;
  size: number;
  born: number;
  /** Where it stood after the last two steps, once it has taken one. */
  steps: { was: THREE.Vector3; at: THREE.Vector3 } | null;
}

export interface EventServices {
  world: EventWorld;
  tune: Tune;
  talk: DialogueManager;
  machine: EventStateMachine;
}

/** One event as it plays: its props, its people, its count and its clock. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- see AnyEventDefinition
export class EventRun<D = any> {
  readonly id: EventId;
  readonly limit: number;
  readonly need: number;
  readonly world: EventWorld;
  /** Seconds left. */
  left: number;
  done = 0;
  t = 0;
  task: string;
  /** The event's own state, from its setup. */
  data!: D;
  readonly actors: EventActor[] = [];
  props: PlacedProp[] = [];
  solids: Solid[] = [];

  constructor(
    private readonly services: EventServices,
    readonly def: AnyEventDefinition,
  ) {
    this.id = def.id;
    this.world = services.world;
    this.limit = this.left = def.limit * services.tune.event_time;
    this.need = def.need;
    this.task = def.task;
  }

  get phase() {
    return this.services.machine.phase;
  }

  /** Whether the task can be worked on now. */
  get live(): boolean {
    return this.phase === 'active';
  }

  /** How near a swing must be. */
  get swingReach(): number {
    return this.services.tune.event_reach;
  }

  /** Borrows a prop and stands it at x, z. */
  prop<K extends PropName>(name: K, x: number, z: number, yaw = 0, size = 1): Prop<K> {
    const prop = this.world.takeProp(name);
    prop.group.position.set(x, 0, z);
    prop.group.rotation.set(0, yaw, 0);
    prop.group.scale.setScalar(0.001);
    this.props.push({ prop, size, born: this.t, steps: null });
    return prop;
  }

  /** Gives one prop back early. */
  drop(prop: Prop): void {
    const i = this.props.findIndex((o) => o.prop === prop);
    if (i < 0) return;
    this.props.splice(i, 1);
    this.world.giveProp(prop);
  }

  person(kind: CharacterKind, x: number, z: number, yaw = 0, clip: ClipName = 'idle', mood: Mood = 'calm') {
    const actor = this.world.borrowActor(kind, x, z, yaw, clip, mood);
    this.actors.push(actor);
    return actor;
  }

  /** Something round to bump into, for as long as the event lasts. */
  solid(x: number, z: number, r: number): Solid {
    const solid = { x, z, r };
    this.solids.push(solid);
    return solid;
  }

  /** Somebody, or something with a mouth, says a line of this event. */
  say(who: Speaker, role: string, life = 1.9, style = ''): void {
    const words = this.services.talk.next(this.id, role);
    if (words) this.world.say(who, words, life, style);
  }

  sound(name: ActionSound): void {
    this.world.sound(name);
  }

  /** Counts one step toward the end, with its pop. */
  point(x: number, z: number): void {
    if (!this.live) return;
    this.done = Math.min(this.need, this.done + 1);
    this.world.scored(this, x, z);
  }

  /** How far the player is from a point. */
  distance(x: number, z: number): number {
    return Math.hypot(this.world.player.x - x, this.world.player.z - z);
  }

  /** Whether the broom reaches a point. */
  reach(x: number, z: number): boolean {
    return this.distance(x, z) < this.swingReach;
  }

  step(dt: number): void {
    for (const { prop, steps } of this.props) {
      if (!steps) continue;
      prop.group.position.copy(steps.at);
      steps.was.copy(steps.at);
    }
    for (const a of this.actors) markPrevious(a);
    this.def.update(this, dt);

    const { machine } = this.services;
    const leaving = machine.over ? Math.max(0, (machine.t - (OUTRO_SECONDS - SHRINK_SECONDS)) / SHRINK_SECONDS) : 0;
    const outro = machine.over ? Math.min(1, Math.max(0.001, (OUTRO_SECONDS - machine.t) / SHRINK_SECONDS)) : 1;
    for (const a of [...this.actors]) {
      this.world.stepActor(a, dt, outro);
      if (a.leave === undefined) continue;
      a.leave -= dt;
      if (a.leave <= 0) this.dismiss(a);
    }
    for (const o of this.props) {
      const { group } = o.prop;
      const age = Math.min(1, (this.t - o.born) * 2.6);
      const pop = age < 1 ? 1 - Math.pow(1 - age, 3) * Math.cos(age * 7) : 1;
      group.scale.setScalar(Math.max(0.001, o.size * pop * (1 - leaving)));
      if (o.steps) o.steps.at.copy(group.position);
      else o.steps = { was: group.position.clone(), at: group.position.clone() };
    }
  }

  /** Shows moving props between the last two steps, as the game does its people. */
  draw(alpha: number): void {
    for (const { prop, steps } of this.props) {
      if (steps) prop.group.position.lerpVectors(steps.was, steps.at, alpha);
    }
  }

  /** Sends everybody and everything home. */
  clear(): void {
    for (const a of [...this.actors]) this.dismiss(a);
    for (const { prop } of this.props) this.world.giveProp(prop);
    this.props = [];
    this.solids = [];
  }

  private dismiss(actor: EventActor): void {
    const i = this.actors.indexOf(actor);
    if (i < 0) return;
    this.actors.splice(i, 1);
    this.world.returnActor(actor);
  }
}
