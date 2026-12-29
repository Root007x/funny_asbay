import type { NpcCharacter } from '../characters/npc/NpcCharacter';
import { AI_STATES, type AiState, type NpcAiConfig } from '../config/npcAi';
import { sensesConfig } from '../config/npcSenses';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import type { SpawnPlace } from '../population/SpawnPlaces';
import type { CollisionWorld } from '../world/collision/CollisionWorld';
import { NpcMover, type NpcBody } from './NpcMover';
import type { LineOfSight } from './LineOfSight';
import { NpcSenses, type PlayerPlace, type SenseEvent } from './NpcSenses';
import { StateMachine, type Change, type Refusal } from './StateMachine';
import { STATES } from './states';
import type { NpcAiContext, NpcOrder } from './types';

/** Where the eyes of all six are, as a share of their height. */
const EYES = 0.79;

const NOTHING: NpcOrder = Object.freeze({});

/** What a mind needs to know of the person it belongs to and of the street. */
export interface BrainParts {
  id: string;
  character: NpcCharacter;
  body: NpcBody;
  spawn: SpawnPlace;
  config: Readonly<NpcAiConfig>;
  collision: CollisionWorld;
  random: Rng;
  /** null while there is no player on the street. */
  player: () => Readonly<PlayerPlace> | null;
  sight: LineOfSight;
  clock: () => number;
  /** 0 to 1, different for each, so that they do not all look in the same step. */
  stagger: number;
  /** Whether somebody stands right ahead of this body. */
  inTheWay(body: NpcBody): boolean;
  changed(id: string, change: Change<AiState>): void;
  refused(id: string, refusal: Refusal<AiState>): void;
  sensed(event: SenseEvent): void;
}

/** The mind of one street character: its state machine, its senses, and what the states have to work with. */
export class NpcBrain {
  readonly context: NpcAiContext;
  private readonly machine: StateMachine<AiState, NpcAiContext>;
  /** What goes with the change that is being asked for. */
  private order: NpcOrder | null = null;

  constructor(parts: BrainParts) {
    const { id, character, body, spawn, config, random, player } = parts;
    const state = () => this.state;
    const previous = () => this.previous;
    this.context = {
      ...{ id, character, body, spawn, config, random, player },
      senses: new NpcSenses({
        ...{ id, body, player, state, eyes: character.height * EYES },
        ...{ sight: parts.sight, clock: parts.clock, stagger: parts.stagger },
        config: sensesConfig(config.sensesOf[character.definition.id]),
        tell: (event) => parts.sensed(event),
      }),
      mover: new NpcMover(body, character.animation, parts.collision, () => parts.inTheWay(body)),
      patrol: { stops: [], next: 0, way: 1 },
      data: Object.fromEntries(AI_STATES.map((name) => [name, NOTHING])) as Record<AiState, NpcOrder>,
      left: 0,
      get state() {
        return state();
      },
      get previous() {
        return previous();
      },
    };
    this.machine = new StateMachine<AiState, NpcAiContext>(STATES, config.transitions, this.context, {
      cooldown: config.cooldown,
      preparing: (from, to) => {
        // After a start they go on with what they were told before.
        if (this.order || from !== 'REACT') this.context.data[to] = this.order ?? NOTHING;
      },
      changed: (change) => parts.changed(id, change),
      refused: (refusal) => parts.refused(id, refusal),
    });
  }

  get state(): AiState | null {
    return this.machine.current;
  }

  get previous(): AiState | null {
    return this.machine.previous;
  }

  /** Seconds in the current state. */
  get elapsed(): number {
    return this.machine.elapsed;
  }

  get history(): readonly Change<AiState>[] {
    return this.machine.history;
  }

  start(): void {
    this.machine.start('IDLE');
  }

  /** Whether request() would be granted now. */
  can(to: AiState): boolean {
    return this.machine.can(to);
  }

  /** Asks for another state. False, and nothing changes, if the table or the cooldown is against it. */
  request(to: AiState, order: NpcOrder | null = null): boolean {
    this.order = order;
    try {
      return this.machine.request(to);
    } finally {
      this.order = null;
    }
  }

  /** Tells the current state something new, such as another place to flee to. */
  direct(order: NpcOrder): void {
    if (this.state) this.context.data[this.state] = order;
  }

  /** The points of the next walks; the first is where they are now. Less than two: they stay where they are. */
  followRoute(stops: readonly Readonly<Point>[]): void {
    Object.assign(this.context.patrol, { stops: stops.map(({ x, z }) => ({ x, z })), next: 1, way: 1 });
  }

  /** Only StreetNpc calls it, once in every step. */
  update(dt: number): void {
    this.context.senses.update(dt);
    this.notice();
    this.machine.update(dt);
  }

  /** Ends it for good: no update and no request does anything afterwards. */
  stop(): void {
    this.context.senses.stop();
    this.machine.stop();
  }

  /** Goes on to what their awareness of the player leads to, if the table and the cooldown allow it. */
  private notice(): void {
    const { state, context } = this;
    const { senses, config } = context;
    const notice = state && config.notices[state];
    if (!notice || !senses.attentive || senses.awareness < notice.at) return;
    // Asking first keeps what is not allowed yet from being reported in every step.
    if (this.can(notice.to)) this.request(notice.to);
  }
}
