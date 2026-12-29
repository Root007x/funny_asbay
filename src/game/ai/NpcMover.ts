import type { NpcAnimation } from '../characters/npc/NpcAnimation';
import type { MovementConfig } from '../config/npcMovement';
import { clamp, lerpAngle, type Moving, type Point } from '../core/math';
import { STEP_UP, type CollisionWorld } from '../world/collision/CollisionWorld';

/** Where somebody stands and stood a step before; the figure is drawn between the two. */
export interface NpcBody extends Moving {
  y: number;
  py: number;
  /** As Three.js turns things about y: 0 is along +z. */
  yaw: number;
  pyaw: number;
}

/** Of the last step. stuck: something or somebody has been in the way for a while. */
export type Progress = 'still' | 'going' | 'there' | 'stuck';

const RADIUS = 0.5;
/** The last bit of a turn takes longer, by this much a second. */
const EASE = 9;
/** This near is there. */
const NEAR = 0.12;
/** Units a second up or down a step. */
const CLIMB = 1.5;
/** Getting on at less than this share of the pace, for this many seconds, is being stuck. */
const HARDLY = 0.3;
const PATIENCE = 0.4;
/** Whoever is stopped by something keeps trying at this pace, in units a second. */
const TRYING = 1;
/** Nobody gets nearer to somebody else than this, middle to middle, and they are parted at this pace. */
const APART = 1;
const PARTING = 3;

/**
 * Moves one body, and is the only thing that does: it speeds up, slows down and turns, goes round the same things as
 * the player on the same ground, and lets the steps of the figure keep time. Whoever has a mind for the body says
 * where to: goTo() a point in a straight line, or run() in a direction. It finds no ways.
 */
export class NpcMover {
  /** What came of the last step. */
  progress: Progress = 'still';
  private to: Point | null = null;
  private heading: number | null = null;
  private pace = 0;
  private going = 0;
  private hindered = 0;
  private readonly near: Readonly<Point>[] = [];

  constructor(
    private readonly body: NpcBody,
    private readonly animation: NpcAnimation,
    private readonly collision: CollisionWorld,
    private readonly config: Readonly<MovementConfig>,
    /** Whether somebody stands in the way of this body. */
    private readonly inTheWay: () => boolean,
    /** Fills a list with everybody who is that near to this body. */
    private readonly neighbours: (within: number, into: Readonly<Point>[]) => void,
  ) {}

  /** Where it is going in a straight line, or null. */
  get target(): Readonly<Point> | null {
    return this.to;
  }

  /** Units a second, now. They always go where they look. */
  get speed(): number {
    return this.going;
  }

  /** Whether it is on its way or wants to be; false also while it still slows down. */
  get wantsToMove(): boolean {
    return this.pace > 0;
  }

  /** Walks to a point and stops for people. pace: units a second. */
  goTo(to: Readonly<Point>, pace: number): void {
    this.to = { x: to.x, z: to.z };
    this.set(null, pace);
    this.hindered = 0;
  }

  /** Runs in a direction until told otherwise. With no pace it only turns there. */
  run(heading: number, pace: number): void {
    this.to = null;
    this.set(heading, pace);
  }

  /** Slows down and then stands. */
  halt(): void {
    this.to = null;
    this.set(null, 0);
    this.hindered = 0;
  }

  /** Stands at once. The clips go at their own pace again. */
  stop(): void {
    this.halt();
    this.going = 0;
    this.progress = 'still';
    this.animation.moveAt(null);
  }

  /** Only NpcBrain calls it, once in every step. */
  update(dt: number): void {
    const { body, to, config } = this;
    let { heading, pace } = this;
    if (to) {
      const left = Math.hypot(to.x - body.x, to.z - body.z);
      if (left < NEAR || this.inTheWay()) {
        this.going = 0;
        this.progress = left < NEAR ? 'there' : 'stuck';
        return;
      }
      heading = Math.atan2(to.x - body.x, to.z - body.z);
      pace = Math.min(pace, Math.sqrt(2 * config.braking * left), left / dt);
    } else if (heading === null && !this.going) {
      this.progress = 'still';
      return;
    }
    // First round, then off.
    if (heading !== null) pace *= Math.max(0, Math.cos(this.turn(heading, dt)));
    this.going =
      pace > this.going
        ? Math.min(pace, this.going + config.acceleration * dt)
        : Math.max(pace, this.going - config.braking * dt);
    if (this.going) this.go(dt);
    else if (!this.wantsToMove) this.animation.moveAt(null);
    this.progress = this.hindered > PATIENCE ? 'stuck' : this.going || this.wantsToMove ? 'going' : 'still';
  }

  private set(heading: number | null, pace: number): void {
    this.heading = heading;
    this.pace = pace;
  }

  /** Turns the body toward a heading, and gives what is left of the turn. */
  private turn(heading: number, dt: number): number {
    const { body, config } = this;
    const left = lerpAngle(body.yaw, heading, 1) - body.yaw;
    const most = config.turnRate * dt;
    const bit = clamp(left * (1 - Math.exp(-EASE * dt)), -most, most);
    body.yaw += bit;
    return left - bit;
  }

  private go(dt: number): void {
    const { body, collision, animation } = this;
    const { x, z } = body;
    const step = this.going * dt;
    // They step over no more than from the street, wherever they are: that is what the grid and the feelers go by.
    collision.move(body, Math.sin(body.yaw) * step, Math.cos(body.yaw) * step, RADIUS);
    this.keepApart(dt);
    const moved = Math.hypot(body.x - x, body.z - z);
    const ground = collision.floorAt(body.x, body.z, body.y + STEP_UP);
    body.y += clamp(ground - body.y, -CLIMB * dt, CLIMB * dt);
    animation.moveAt(moved / dt);
    this.hindered = moved < step * HARDLY ? this.hindered + dt : 0;
    if (moved < step * 0.9) this.going = Math.min(this.going, Math.max(moved / dt, TRYING));
  }

  /** Steps aside for whoever they have come too near to. Walkers have stopped before that. */
  private keepApart(dt: number): void {
    const { body, near, collision } = this;
    this.neighbours(APART, near);
    for (const { x, z } of near) {
      const [dx, dz] = [body.x - x, body.z - z];
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-6) continue;
      const aside = Math.min(APART - distance, PARTING * dt) / distance;
      collision.move(body, dx * aside, dz * aside, RADIUS);
    }
  }
}
