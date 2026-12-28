import type { Actor } from '../npc/types';
import type { EventRun } from './engine/EventRun';

export type EventId =
  | 'returnDate'
  | 'leaderCall'
  | 'suitcase'
  | 'newsVan'
  | 'press'
  | 'gate'
  | 'convoy'
  | 'announce'
  | 'rumour'
  | 'countdown'
  | 'gatekeeper'
  | 'speech';

/** Where the player should go next, and what to do there. */
export interface EventGoal {
  x: number;
  z: number;
  /** Height of the marker. */
  y?: number;
  act: 'swing' | 'go' | 'wait' | 'think' | 'beat';
  /** For 'beat': seconds from the nearest beat. */
  off?: number;
}

/** Somebody who belongs to an event. They cannot be caught. */
export interface EventActor extends Actor {
  size: number;
  /** Height above the ground. */
  lift: number;
  born: number;
  /** Seconds until they go, once they are leaving. */
  leave?: number;
}

/** One random event. D is what the event itself keeps track of while it runs. */
export interface EventDefinition<D> {
  id: EventId;
  title: string;
  task: string;
  /** Seconds to finish it. */
  limit: number;
  /** Points needed to win. */
  need: number;
  /** Sets the stage and returns the event's own state. */
  setup(e: EventRun<undefined>): D;
  update(e: EventRun<D>, dt: number): void;
  goal(e: EventRun<D>): EventGoal | null;
  /** The player swung the broom. */
  swing?(e: EventRun<D>): void;
  win?(e: EventRun<D>): void;
  lose?(e: EventRun<D>): void;
  /** What the card shows instead of "done / need". */
  count?(e: EventRun<D>): string;
}

/** An event whose own state is its own business: how the engine sees all of them. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each event's state type differs, and only that event reads it
export type AnyEventDefinition = EventDefinition<any>;

/** Keeps an event's state type inside its own file. */
export const defineEvent = <D>(definition: EventDefinition<D>): EventDefinition<D> => definition;
