export type EventPhase = 'idle' | 'announce' | 'active' | 'won' | 'lost';

const NEXT: Record<EventPhase, readonly EventPhase[]> = {
  idle: ['announce'],
  announce: ['active'],
  active: ['won', 'lost'],
  won: ['idle'],
  lost: ['idle'],
};

/** idle, announce, active, then won or lost, and idle again. Any other step is a mistake. */
export class EventStateMachine {
  phase: EventPhase = 'idle';
  /** Seconds in this phase. */
  t = 0;

  get over(): boolean {
    return this.phase === 'won' || this.phase === 'lost';
  }

  go(to: EventPhase): void {
    if (!NEXT[this.phase].includes(to)) throw new Error(`An event cannot go from ${this.phase} to ${to}.`);
    this.phase = to;
    this.t = 0;
  }

  /** Back to idle from anywhere: a restart. */
  drop(): void {
    this.phase = 'idle';
    this.t = 0;
  }
}
