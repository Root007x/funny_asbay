import type { NpcCharacter } from '../characters/npc/NpcCharacter';
import { AI_STATES, type AiState, type NpcAiConfig } from '../config/npcAi';
import { movementConfig } from '../config/npcMovement';
import { personalityConfig } from '../config/npcPersonality';
import { sensesConfig } from '../config/npcSenses';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import type { SpawnPlace } from '../population/SpawnPlaces';
import type { CollisionWorld } from '../world/collision/CollisionWorld';
import type { CoverRegistry } from '../world/cover/CoverRegistry';
import { Escape } from './Escape';
import type { EscapePlanner } from './EscapePlanner';
import { Hideout } from './Hideout';
import type { HidingPlanner } from './HidingPlanner';
import { Manners } from './Manners';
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
  /** Other chances, for how they carry themselves. */
  whim: Rng;
  /** null while there is no player on the street. */
  player: () => Readonly<PlayerPlace> | null;
  sight: LineOfSight;
  clock: () => number;
  /** 0 to 1, different for each, so that they do not all look in the same step. */
  stagger: number;
  /** Whether somebody stands right ahead of this body. */
  inTheWay(body: NpcBody): boolean;
  /** Fills a list with everybody else who is within a distance of this body. */
  neighbours(body: NpcBody, within: number, into: Readonly<Point>[]): void;
  /** Works out ways to escape, for everybody. */
  planner: EscapePlanner;
  /** What one can hide behind, who hides where, and how to choose. */
  covers: CoverRegistry;
  hider: HidingPlanner;
  changed(id: string, change: Change<AiState>): void;
  refused(id: string, refusal: Refusal<AiState>): void;
  sensed(event: SenseEvent): void;
}

/** The mind of one street character: its state machine, its senses, its movement, its manners, and what the states work with. */
export class NpcBrain {
  readonly context: NpcAiContext;
  private readonly machine: StateMachine<AiState, NpcAiContext>;
  /** What goes with the change that is being asked for. */
  private order: NpcOrder | null = null;

  constructor(parts: BrainParts) {
    const { id, character, body, spawn, config, random, player, collision, planner } = parts;
    const { personality, manner, id: kind } = character.definition;
    const profile = personalityConfig(personality, manner, config.personalityOf[personality]);
    const manners = new Manners({ character, profile, random: parts.whim });
    const usual = movementConfig(config.movementOf[kind]);
    const movement = movementConfig(usual, { topSpeed: usual.topSpeed * manners.pace.run });
    const neighbours = (within: number, into: Readonly<Point>[]) => parts.neighbours(body, within, into);
    const inTheWay = () => parts.inTheWay(body);
    const mover = new NpcMover(body, character.animation, collision, movement, inTheWay, neighbours);
    const state = () => this.state;
    const previous = () => this.previous;
    const escape = new Escape({ body, mover, planner, collision, config: movement, player, random, neighbours });
    const senses = new NpcSenses({
      ...{ id, body, player, state, eyes: character.height * EYES, posture: () => hideout.posture },
      ...{ sight: parts.sight, clock: parts.clock, stagger: parts.stagger },
      config: sensesConfig(config.sensesOf[kind]),
      tell: (event) => parts.sensed(event),
    });
    const hideout: Hideout = new Hideout({
      ...{ id, body, height: character.height, mover, escape, senses, movement, player, random, neighbours },
      ...{ planner: parts.hider, covers: parts.covers, config: config.hiding, manner: profile.hiding },
    });
    this.context = {
      ...{ id, character, body, spawn, config, movement, random, player, mover, manners },
      ...{ escape, senses, hideout, handover: null },
      patrol: { stops: [], next: 0, way: 1 },
      data: Object.fromEntries(AI_STATES.map((name) => [name, NOTHING])) as Record<AiState, NpcOrder>,
      left: 0,
      wait: 0,
      gait: 'IDLE',
      style: null,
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
        const { data, handover } = this.context;
        if (this.order || from !== 'REACT') data[to] = this.order ?? handover ?? NOTHING;
        this.context.handover = null;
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
    this.context.hideout.pass(dt);
    this.notice();
    this.machine.update(dt);
    if (!this.state) return;
    this.context.mover.update(dt);
    this.context.manners.update(dt, this.context);
  }

  /** Ends it for good: no update and no request does anything afterwards. */
  stop(): void {
    this.context.senses.stop();
    this.machine.stop();
    this.context.mover.stop();
  }

  /** Goes on to what their awareness of the player leads to, if the table and the cooldown allow it. */
  private notice(): void {
    const { state, context } = this;
    const { senses, config, manners, wait } = context;
    const notice = state && config.notices[state];
    if (!notice || !senses.attentive || senses.awareness < notice.at) return;
    // It has not sunk in yet, or they know already what comes next.
    if (state === 'ALERT' && (wait > 0 || context.data.ALERT.next)) return;
    // Asking first keeps what is not allowed yet from being reported in every step.
    if (this.can(notice.to)) this.request(notice.to, notice.to === 'ALERT' ? { delay: manners.delay() } : null);
  }
}
