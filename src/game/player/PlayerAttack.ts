import { tune, type TuningKey } from '../config/tuning';

export type AttackKind = 'LIGHT_ATTACK' | 'HEAVY_ATTACK';
export type AttackState = 'IDLE' | 'HEAVY_CHARGE' | AttackKind;

/**
 * charge: a heavy attack is being held back. charged: it cannot get any stronger. start: the broom sets off.
 * strike: the moment it would hit. end: the player is free again, also when a charge was called off.
 */
export type AttackPhase = 'charge' | 'charged' | 'start' | 'strike' | 'end';
export type AttackListener = (phase: AttackPhase, kind: AttackKind) => void;

interface AttackSpec {
  /** Seconds it lasts. */
  time: TuningKey;
  /** Seconds from its start until the same attack may start again. */
  cooldown: TuningKey;
  /** The share of it that has passed when the broom strikes. */
  strikeAt: number;
}
const SPECS: Readonly<Record<AttackKind, AttackSpec>> = {
  LIGHT_ATTACK: { time: 'light_attack_time', cooldown: 'light_attack_cooldown', strikeAt: 0.35 },
  HEAVY_ATTACK: { time: 'heavy_attack_time', cooldown: 'heavy_attack_cooldown', strikeAt: 0.3 },
};
/** An attack asked for this many seconds early still counts. */
const BUFFER = 0.18;
/** Seconds a heavy attack is held back at least, so that a quick click still lifts the broom first. */
const SHORTEST_CHARGE = 0.2;

/**
 * Which attack the player is making: one at a time, each with its own cooldown. It knows nothing of keys, poses or
 * people; whoever cares listens with on().
 */
export class PlayerAttack {
  state: AttackState = 'IDLE';
  /** Seconds into the attack or the charge. */
  elapsed = 0;
  /** How far the heavy attack was charged, 0 to 1. A light one has none. */
  power = 0;

  private struck = false;
  private held = false;
  /** The last attack asked for, and for how long that still counts. */
  private wish: AttackKind = 'LIGHT_ATTACK';
  private wishLeft = 0;
  private readonly rest: Record<AttackKind, number> = { LIGHT_ATTACK: 0, HEAVY_ATTACK: 0 };
  private readonly listeners = new Set<AttackListener>();

  /** How much of the attack has passed, 0 to 1, or -1 without one. A charge is not yet an attack. */
  get progress(): number {
    return this.state === 'IDLE' || this.state === 'HEAVY_CHARGE'
      ? -1
      : Math.min(1, this.elapsed / tune[SPECS[this.state].time]);
  }

  /** Calls back at every phase of every attack. Returns how to stop that. */
  on(listener: AttackListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Asks for an attack. It starts in the next step that allows it, or not at all. */
  request(kind: AttackKind): void {
    this.wish = kind;
    this.wishLeft = BUFFER;
  }

  /** Whether the button of the heavy attack is down. It charges while it is, and strikes when it is let go. */
  hold(on: boolean): void {
    this.held = on;
  }

  /** Calls off a charge. An attack on its way cannot be stopped. */
  cancel(): void {
    this.held = false;
    this.wishLeft = 0;
    if (this.state !== 'HEAVY_CHARGE') return;
    this.state = 'IDLE';
    this.tell('end', 'HEAVY_ATTACK');
  }

  /** Forgets everything, without a call to the listeners. */
  reset(): void {
    this.state = 'IDLE';
    this.elapsed = this.wishLeft = this.power = 0;
    this.held = false;
    this.rest.LIGHT_ATTACK = this.rest.HEAVY_ATTACK = 0;
  }

  step(dt: number): void {
    this.rest.LIGHT_ATTACK -= dt;
    this.rest.HEAVY_ATTACK -= dt;
    if (this.state === 'IDLE') this.begin();
    this.wishLeft -= dt;
    if (this.state === 'HEAVY_CHARGE') this.stepCharge(dt);
    else if (this.state !== 'IDLE') this.stepAttack(this.state, dt);
  }

  /** Starts what was asked for, if it has rested enough. A button still held counts as asking. */
  private begin(): void {
    const kind = this.wishLeft > 0 ? this.wish : this.held ? 'HEAVY_ATTACK' : null;
    if (!kind || this.rest[kind] > 0) return;
    this.power = 0;
    if (kind === 'LIGHT_ATTACK') {
      this.start(kind);
      return;
    }
    this.state = 'HEAVY_CHARGE';
    this.elapsed = this.wishLeft = 0;
    this.tell('charge', kind);
  }

  private stepCharge(dt: number): void {
    const before = this.power;
    this.elapsed += dt;
    this.power = Math.min(1, this.elapsed / tune.heavy_charge_time);
    if (before < 1 && this.power === 1) this.tell('charged', 'HEAVY_ATTACK');
    if (!this.held && this.elapsed >= SHORTEST_CHARGE) this.start('HEAVY_ATTACK');
  }

  private stepAttack(kind: AttackKind, dt: number): void {
    const time = tune[SPECS[kind].time];
    this.elapsed += dt;
    if (!this.struck && this.elapsed >= time * SPECS[kind].strikeAt) {
      this.struck = true;
      this.tell('strike', kind);
    }
    if (this.elapsed <= time) return;
    this.state = 'IDLE';
    this.tell('end', kind);
  }

  private start(kind: AttackKind): void {
    this.state = kind;
    this.elapsed = this.wishLeft = 0;
    this.struck = false;
    this.rest[kind] = tune[SPECS[kind].cooldown];
    this.tell('start', kind);
  }

  private tell(phase: AttackPhase, kind: AttackKind): void {
    for (const listener of this.listeners) listener(phase, kind);
  }
}
