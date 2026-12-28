import { tune, type TuningKey } from '../config/tuning';

export type AttackKind = 'LIGHT_ATTACK' | 'HEAVY_ATTACK';
export type AttackState = 'IDLE' | AttackKind;

/** start: the broom sets off. strike: the moment it would hit. end: the player is free again. */
export type AttackPhase = 'start' | 'strike' | 'end';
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
  HEAVY_ATTACK: { time: 'heavy_attack_time', cooldown: 'heavy_attack_cooldown', strikeAt: 0.6 },
};
/** An attack asked for this many seconds early still counts. */
const BUFFER = 0.18;

/**
 * Which attack the player is making: one at a time, each with its own cooldown. It knows nothing of keys, poses or
 * people; whoever cares listens with on().
 */
export class PlayerAttack {
  state: AttackState = 'IDLE';
  /** Seconds into the attack. */
  elapsed = 0;

  private struck = false;
  /** The last attack asked for, and for how long that still counts. */
  private wish: AttackKind = 'LIGHT_ATTACK';
  private wishLeft = 0;
  private readonly rest: Record<AttackKind, number> = { LIGHT_ATTACK: 0, HEAVY_ATTACK: 0 };
  private readonly listeners = new Set<AttackListener>();

  /** How much of the attack has passed, 0 to 1, or -1 without one. */
  get progress(): number {
    return this.state === 'IDLE' ? -1 : Math.min(1, this.elapsed / tune[SPECS[this.state].time]);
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

  /** Forgets everything, without a call to the listeners. */
  reset(): void {
    this.state = 'IDLE';
    this.elapsed = this.wishLeft = 0;
    this.rest.LIGHT_ATTACK = this.rest.HEAVY_ATTACK = 0;
  }

  step(dt: number): void {
    this.rest.LIGHT_ATTACK -= dt;
    this.rest.HEAVY_ATTACK -= dt;
    if (this.wishLeft > 0 && this.state === 'IDLE' && this.rest[this.wish] <= 0) this.start(this.wish);
    this.wishLeft -= dt;
    if (this.state === 'IDLE') return;

    const kind = this.state;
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
