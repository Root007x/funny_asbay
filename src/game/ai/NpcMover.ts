import type { NpcAnimation } from '../characters/npc/NpcAnimation';
import { clamp, turnToward, type Moving, type Point } from '../core/math';
import { STEP_UP, type CollisionWorld } from '../world/collision/CollisionWorld';

/** Where somebody stands and stood a step before; the figure is drawn between the two. */
export interface NpcBody extends Moving {
  y: number;
  py: number;
  /** As Three.js turns things about y: 0 is along +z. */
  yaw: number;
  pyaw: number;
}

export type Progress = 'still' | 'going' | 'there' | 'stuck';

const RADIUS = 0.5;
const TURN_RATE = 6;
/** This near is there. */
const NEAR = 0.12;
/** Units a second up or down a step. */
const CLIMB = 1.5;
/** Getting on at less than this share of the pace, for this many seconds, is being stuck. */
const HARDLY = 0.3;
const PATIENCE = 0.5;

/**
 * Walks somebody straight to a point, over the same ground and round the same things as the player. It finds no ways:
 * whoever sends somebody off says where, point by point.
 */
export class NpcMover {
  private to: Point | null = null;
  private pace = 0;
  private hindered = 0;

  constructor(
    private readonly body: NpcBody,
    private readonly animation: NpcAnimation,
    private readonly collision: CollisionWorld,
    /** Whether somebody stands in the way of this body. */
    private readonly inTheWay: () => boolean,
  ) {}

  /** Where it is going, or null. */
  get target(): Readonly<Point> | null {
    return this.to;
  }

  /** pace: units a second. */
  goTo(to: Point, pace: number): void {
    this.to = to;
    this.pace = pace;
    this.hindered = 0;
  }

  /** Stays here. The clips go at their own pace again. */
  stop(): void {
    this.to = null;
    this.animation.moveAt(null);
  }

  update(dt: number): Progress {
    const { body, to, collision, animation } = this;
    if (!to) return 'still';
    const [dx, dz] = [to.x - body.x, to.z - body.z];
    const left = Math.hypot(dx, dz);
    if (left < NEAR) return 'there';
    if (this.inTheWay()) return 'stuck';
    const heading = Math.atan2(dx, dz);
    turnToward(body, heading, TURN_RATE, dt);
    // First round, then off.
    const pace = this.pace * Math.max(0, Math.cos(heading - body.yaw));
    const step = Math.min(left, pace * dt);
    const { x, z } = body;
    collision.move(body, (dx / left) * step, (dz / left) * step, RADIUS, body.y + STEP_UP);
    const moved = Math.hypot(body.x - x, body.z - z);
    const ground = collision.floorAt(body.x, body.z, body.y + STEP_UP);
    body.y += clamp(ground - body.y, -CLIMB * dt, CLIMB * dt);
    animation.moveAt(moved / dt);
    this.hindered = moved < step * HARDLY ? this.hindered + dt : 0;
    return this.hindered > PATIENCE ? 'stuck' : 'going';
  }
}
