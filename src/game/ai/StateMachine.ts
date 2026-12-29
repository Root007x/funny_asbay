/** One state of somebody. It keeps nothing itself, so one object serves everybody: what differs is in the context. */
export interface State<Id extends string, Context> {
  enter(context: Context): void;
  /** Called in every step. Gives the state to go on to, or null to stay. */
  update(context: Context, dt: number): Id | null;
  /** Undoes what enter() began. Also called when somebody goes for good. */
  exit(context: Context): void;
}

export interface Change<Id> {
  from: Id;
  to: Id;
  /** Seconds spent in `from`. */
  after: number;
  /** Seconds since the start. */
  at: number;
}

/**
 * stopped: it has not been started, or has ended. busy: in the middle of another change. same: that is the state now.
 * forbidden: not in the table. soon: too little time since the last change.
 */
export type RefusalReason = 'stopped' | 'busy' | 'same' | 'forbidden' | 'soon';

export interface Refusal<Id> {
  from: Id | null;
  to: Id;
  reason: RefusalReason;
}

export interface MachineOptions<Id> {
  /** The least time between two changes, in seconds. */
  cooldown: number;
  /** Called between leaving one state and entering the next. */
  preparing?(from: Id, to: Id): void;
  /** Called when a change is complete. */
  changed?(change: Change<Id>): void;
  refused?(refusal: Refusal<Id>): void;
}

/** Changes kept to look back at. */
const KEPT = 12;

/**
 * Is in one state at a time and changes only as its table allows. Whatever is refused changes nothing. It knows
 * nothing of street characters.
 */
export class StateMachine<Id extends string, Context> {
  private now: Id | null = null;
  private before: Id | null = null;
  private spent = 0;
  private clock = 0;
  private busy = false;
  private ended = false;
  /** The current state wants to go where it may not. Said once, not in every step. */
  private complained = false;
  private readonly past: Change<Id>[] = [];

  constructor(
    private readonly states: Readonly<Record<Id, State<Id, Context>>>,
    private readonly table: Readonly<Record<Id, readonly Id[]>>,
    private readonly context: Context,
    private readonly options: MachineOptions<Id>,
  ) {}

  get current(): Id | null {
    return this.now;
  }

  get previous(): Id | null {
    return this.before;
  }

  /** Seconds in the current state. */
  get elapsed(): number {
    return this.spent;
  }

  /** The last changes, the latest at the end. */
  get history(): readonly Change<Id>[] {
    return this.past;
  }

  /** Enters the first state. Only the first call counts. */
  start(id: Id): void {
    if (this.now !== null || this.ended) return;
    this.now = id;
    this.states[id].enter(this.context);
  }

  /** Whether request() would be granted now. */
  can(to: Id): boolean {
    return this.objection(to) === null;
  }

  /** Changes to a state. False, and nothing happens, if that is not allowed. */
  request(to: Id): boolean {
    const reason = this.objection(to);
    const from = this.now;
    if (reason !== null || from === null) {
      this.options.refused?.({ from, to, reason: reason ?? 'stopped' });
      return false;
    }
    const change = { from, to, after: this.spent, at: this.clock };
    this.busy = true;
    try {
      this.states[from].exit(this.context);
      this.before = from;
      this.now = to;
      this.spent = 0;
      this.complained = false;
      this.options.preparing?.(from, to);
      this.states[to].enter(this.context);
    } finally {
      this.busy = false;
    }
    this.past.push(change);
    if (this.past.length > KEPT) this.past.shift();
    this.options.changed?.(change);
    return true;
  }

  update(dt: number): void {
    const { now } = this;
    if (now === null) return;
    this.clock += dt;
    this.spent += dt;
    const next = this.states[now].update(this.context, dt);
    // A state that is over waits for the cooldown.
    if (next === null || this.complained || this.objection(next) === 'soon') return;
    if (!this.request(next) && this.now === now) this.complained = true;
  }

  /** Leaves the current state for good. */
  stop(): void {
    const { now } = this;
    this.ended = true;
    this.now = null;
    if (now !== null) this.states[now].exit(this.context);
  }

  private objection(to: Id): RefusalReason | null {
    const { now } = this;
    if (now === null) return 'stopped';
    if (this.busy) return 'busy';
    if (to === now) return 'same';
    if (!this.table[now].includes(to)) return 'forbidden';
    return this.spent < this.options.cooldown ? 'soon' : null;
  }
}
