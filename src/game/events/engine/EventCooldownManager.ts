import type { Tune } from '../../config/tuning';
import type { Rng } from '../../core/random';

export type CooldownTuning = Pick<Tune, 'event_gap_min' | 'event_gap_max' | 'event_rest' | 'event_first_pool'>;

/** Decides when the next event is due and which ones have rested long enough. */
export class EventCooldownManager<Id extends string = string> {
  /** Seconds to the next event. */
  wait = 0;
  private count = 0;
  private last = new Map<Id, number>();

  constructor(
    private readonly ids: readonly Id[],
    private readonly tune: CooldownTuning,
    private readonly rand: Rng,
  ) {
    this.reset();
  }

  reset(): void {
    this.count = 0;
    this.last.clear();
    this.rewind();
  }

  /** Starts the wait for the next event, counted from this one's start. */
  rewind(): void {
    const min = this.tune.event_gap_min;
    const max = Math.max(min, this.tune.event_gap_max);
    this.wait = min + this.rand() * (max - min);
  }

  /** Counts down; true once the next event is due. */
  tick(dt: number): boolean {
    this.wait -= dt;
    return this.wait <= 0;
  }

  used(id: Id): void {
    this.last.set(id, ++this.count);
  }

  /** The kinds in the hat: a few at first, one more after every event. */
  pool(): Id[] {
    return this.ids.slice(0, Math.min(this.ids.length, this.tune.event_first_pool + this.count));
  }

  rested(id: Id): boolean {
    const last = this.last.get(id);
    return last === undefined || this.count - last >= Math.min(this.tune.event_rest, this.pool().length - 1);
  }

  /** A rested kind, one never seen first. */
  choose(): Id {
    const rested = this.pool().filter((id) => this.rested(id));
    const fresh = rested.filter((id) => !this.last.has(id));
    const from = fresh.length ? fresh : rested;
    return from[Math.floor(this.rand() * from.length)];
  }
}
