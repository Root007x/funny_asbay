import type { MovementConfig } from '../config/npcMovement';
import { clamp, type Point } from '../core/math';
import type { Rng } from '../core/random';
import type { CollisionWorld } from '../world/collision/CollisionWorld';
import { distanceToLine, type EscapePlan, type EscapePlanner } from './EscapePlanner';
import type { NpcBody, NpcMover } from './NpcMover';
import type { PlayerPlace } from './NpcSenses';
import { avoid, clearAhead, flee, seek, separate, wander, type Feelers } from './steering';
import type { NpcOrder } from './types';

export type EscapeStatus =
  /** Not running away. */
  | 'none'
  | 'running'
  /** Stops for a moment, not sure of the way. */
  | 'hesitating'
  /** Far enough for now. */
  | 'waiting'
  /** There is nowhere better to be. */
  | 'cornered'
  /** At the place they were told to go to. */
  | 'there';

/** A corner of the way this near is reached; so is the end. */
const REACHED = 0.7;
/** The player drives people off directly within this. */
const FEAR = 8;
/** Between two plans, however bad the last one was; and between two tries of somebody cornered. */
const PLAN_GAP = 0.35;
const TRY_AGAIN = 0.5;
/** Who waits runs on when the player is nearer than this share of the safe distance. */
const UNEASY = 0.8;
/** A corner of the way this near to the player is no good any more. */
const SPOILT = 3;
/** Whoever is wary cuts no corner so that it brings them nearer to the player than this. */
const WIDE = 3.8;
/** The feelers to the sides point this far from the one ahead. */
export const FAN = 0.6;
/** Nobody runs in a direction that is not free for this far, if the way itself is. */
const FREE = 0.9;
/** Nobody stops to think while the player is nearer than this. */
const NO_TIME = 5;
/** Where they got stuck is so far ahead of them, and is kept in mind for this long. */
const TROUBLE_AHEAD = 1.9;
const TROUBLE_TIME = 3;
/** How fast they go over from one side to the other, in shares a second. */
const SWAY = 4;

const NO_ORDER: NpcOrder = Object.freeze({});
const distance = (a: Readonly<Point>, b: Readonly<Point>) => Math.hypot(a.x - b.x, a.z - b.z);

export interface EscapeParts {
  body: NpcBody;
  mover: NpcMover;
  planner: EscapePlanner;
  collision: CollisionWorld;
  config: Readonly<MovementConfig>;
  player: () => Readonly<PlayerPlace> | null;
  random: Rng;
  neighbours: (within: number, into: Readonly<Point>[]) => void;
}

/**
 * The escape of one person: follows a plan of the EscapePlanner corner by corner, puts the parts of the steering
 * together to a direction for the mover, and asks for another plan when this one has become old, blocked or dangerous.
 * It knows nothing of states; the states begin it, update it and end it.
 */
export class Escape {
  status: EscapeStatus = 'none';
  /** How often a plan was made, and how often the way was blocked. */
  plans = 0;
  blocked = 0;
  /** What the last look ahead found, in which direction; for the debug view. */
  readonly feelers: Feelers = { left: 1, ahead: 1, right: 1 };
  heading = 0;

  private current: EscapePlan | null = null;
  private given: NpcOrder = NO_ORDER;
  /** What is left of it. */
  private order: NpcOrder = NO_ORDER;
  private next = 0;
  private think = 0;
  private replanIn = 0;
  private sincePlan = 0;
  private pause = 0;
  private trouble: Point | null = null;
  private troubleLeft = 0;
  private sway = 0;
  private swayTo = 0;
  private swayIn = 0;
  private side: 1 | -1 = 1;
  private readonly others: Readonly<Point>[] = [];
  private readonly sum: Point = { x: 0, z: 0 };

  constructor(private readonly parts: EscapeParts) {}

  get plan(): EscapePlan | null {
    return this.current;
  }

  /** What they were told when they began. */
  get orders(): NpcOrder {
    return this.given;
  }

  /** The corner of the way they are heading for, or null. */
  get waypoint(): Readonly<Point> | null {
    return this.current?.way[this.next] ?? null;
  }

  /** Whether the player is far enough away, or not there at all. */
  get safe(): boolean {
    const threat = this.parts.player();
    return !threat || distance(threat, this.parts.body) >= this.parts.config.safe;
  }

  /** Whether they are still on their way to where they were told to go. */
  get underOrders(): boolean {
    return !!(this.order.target ?? this.order.direction) && (this.status === 'running' || this.status === 'hesitating');
  }

  /** Works out a way and turns to it, without a step yet. */
  prepare(order: NpcOrder): void {
    this.order = order;
    this.makePlan();
    const { waypoint } = this;
    const { body, mover } = this.parts;
    if (waypoint) mover.run(Math.atan2(waypoint.x - body.x, waypoint.z - body.z), 0);
  }

  /** Sets off. Without an order they run from the player. */
  begin(order: NpcOrder): void {
    const { random } = this.parts;
    this.given = this.order = order;
    this.think = 0;
    this.trouble = null;
    this.sway = 0;
    this.side = random() < 0.5 ? 1 : -1;
    this.setOff();
    this.maybeHesitate();
    if (this.status === 'running') this.steer();
  }

  /** Slows down and stays, for as long as it is safe. */
  rest(): void {
    this.status = 'waiting';
    this.parts.mover.halt();
  }

  end(): void {
    this.status = 'none';
    this.current = null;
    this.parts.mover.halt();
  }

  update(dt: number): void {
    const { config, mover } = this.parts;
    this.sincePlan += dt;
    this.replanIn -= dt;
    this.troubleLeft -= dt;
    if (this.troubleLeft <= 0) this.trouble = null;
    this.waver(dt);
    if (this.status === 'hesitating') {
      // First they have to come to a stand.
      if (!mover.speed) this.pause -= dt;
      if (this.pause > 0) return;
      this.status = 'running';
      this.think = 0;
    }
    // Being stuck cannot wait.
    if (this.status === 'running' && mover.progress === 'stuck' && this.sincePlan > PLAN_GAP) this.getUnstuck();
    this.think -= dt;
    if (this.think > 0) return;
    this.think = config.thinkEvery;
    if (this.status === 'running') this.follow();
    else if (this.status === 'waiting' || this.status === 'cornered') this.watch();
    if (this.status === 'running') this.steer();
  }

  // ---- Plans

  private makePlan(): boolean {
    const { body, planner, config, random, player, neighbours } = this.parts;
    neighbours(config.reachMax, this.others);
    this.plans++;
    this.sincePlan = 0;
    this.replanIn = config.replanMin + random() * (config.replanMax - config.replanMin);
    const plan = planner.plan({
      ...{ from: body, threat: player(), others: this.others, trouble: this.trouble },
      ...{ order: this.order, config, random },
    });
    if (!plan) return false;
    this.current = plan;
    this.next = 0;
    return true;
  }

  /** Runs to somewhere new, or stays where nowhere is better. */
  private setOff(): void {
    if (this.makePlan()) {
      this.status = 'running';
      return;
    }
    this.current = null;
    this.rest();
    if (!this.safe) this.status = 'cornered';
  }

  private maybeHesitate(): void {
    const { config, random, player, body, mover } = this.parts;
    if (this.status !== 'running' || !config.hesitate || random() >= config.hesitate) return;
    const threat = player();
    if (threat && distance(threat, body) < NO_TIME) return;
    this.status = 'hesitating';
    this.pause = config.hesitateTime * (0.6 + 0.8 * random());
    mover.halt();
  }

  private getUnstuck(): void {
    const { body } = this.parts;
    this.blocked++;
    const [x, z] = [body.x + Math.sin(this.heading) * TROUBLE_AHEAD, body.z + Math.cos(this.heading) * TROUBLE_AHEAD];
    this.trouble = { x, z };
    this.troubleLeft = TROUBLE_TIME;
    this.setOff();
  }

  /** On to the next corner; and to another plan if this one is at its end or no good any more. */
  private follow(): void {
    const { body, planner, player } = this.parts;
    const { current } = this;
    if (!current) return;
    const { way } = current;
    const last = way.length - 1;
    while (this.next < last && (distance(body, way[this.next]) < REACHED || this.canCut(way[this.next + 1])))
      this.next++;
    if (this.next === last && distance(body, way[last]) < REACHED) {
      this.arrive();
      return;
    }
    if (this.sincePlan < PLAN_GAP) return;
    const threat = player();
    const corner = way[this.next];
    const spoilt = threat && !current.desperate && distance(threat, corner) < Math.min(SPOILT, distance(threat, body));
    if (this.order.target) {
      if (!planner.straight(body, corner)) this.setOff();
    } else if (spoilt || !planner.straight(body, corner)) this.setOff();
    // A change of mind: the old way will do if there is no other.
    else if (this.replanIn <= 0 && this.makePlan()) this.maybeHesitate();
  }

  /** Whether they can go straight to a corner after the next. Whoever is wary does not cut a way round the player short. */
  private canCut(corner: Readonly<Point>): boolean {
    const { body, planner, player } = this.parts;
    if (!planner.straight(body, corner)) return false;
    const threat = this.order.wary ? player() : null;
    return !threat || distanceToLine(threat, body, corner) >= Math.min(WIDE, distance(threat, body));
  }

  private arrive(): void {
    if (this.order.target) {
      this.rest();
      this.status = 'there';
      return;
    }
    this.order = NO_ORDER;
    if (this.safe) {
      this.rest();
      return;
    }
    this.setOff();
    this.maybeHesitate();
  }

  /** Stands, but not for long if the player comes. */
  private watch(): void {
    const { player, body, config } = this.parts;
    const threat = player();
    if (this.safe) this.status = 'waiting';
    if (!threat) return;
    const near = distance(threat, body) < config.safe * UNEASY;
    if (near && this.sincePlan > (this.status === 'cornered' ? TRY_AGAIN : PLAN_GAP)) this.setOff();
  }

  // ---- Steering

  /** Lets the side they wander to come and go, without jumps. */
  private waver(dt: number): void {
    const { config, random } = this.parts;
    this.swayIn -= dt;
    if (this.swayIn <= 0) {
      this.swayIn = config.wanderEvery * (0.6 + 0.8 * random());
      this.swayTo = random() * 2 - 1;
    }
    this.sway += clamp(this.swayTo - this.sway, -SWAY * dt, SWAY * dt);
  }

  private steer(): void {
    const { waypoint, sum, feelers, others } = this;
    if (!waypoint) return;
    const { body, mover, config, collision, player, neighbours } = this.parts;
    const { weights, lookAhead, room } = config;
    const threat = player();
    sum.x = sum.z = 0;
    seek(sum, weights.seek, body, waypoint);
    const direct = Math.atan2(sum.x, sum.z);
    if (threat) flee(sum, weights.flee, body, threat, FEAR);
    neighbours(room, others);
    separate(sum, weights.separation, body, others, room);
    wander(sum, weights.wander, direct, this.sway);

    // What lies behind the corner they go to does not matter yet.
    const heading = Math.atan2(sum.x, sum.z);
    const look = Math.min(lookAhead, distance(body, waypoint) + REACHED);
    const feel = (aside: number) => clearAhead(collision, body, heading + aside, look) / look;
    feelers.ahead = feel(0);
    feelers.left = feel(FAN);
    feelers.right = feel(-FAN);
    if (Math.abs(feelers.left - feelers.right) > 0.15) this.side = feelers.left > feelers.right ? 1 : -1;
    avoid(sum, weights.avoid, heading, feelers, this.side);

    this.heading = Math.atan2(sum.x, sum.z);
    // The way is free by itself. The other parts may bend it, but not into a wall.
    if (clearAhead(collision, body, this.heading, FREE) < FREE) this.heading = direct;
    mover.run(this.heading, config.topSpeed);
  }
}
