import { tune } from '../config/tuning';
import { clamp, markPrevious, turnToward, type Moving, type Point } from '../core/math';
import type { MoveIntent } from '../input/InputController';
import { STEP_UP, type CollisionWorld } from '../world/collision/CollisionWorld';

/** The player is an upright capsule: this wide, and as high as whatever is in the way. */
export const PLAYER_RADIUS = 0.5;
export const PLAYER_HEIGHT = 2.3;
/** How fast the feet follow a kerb or a step up or down. */
const CLIMB = 5;
/** A push of the stick this small does not turn the player. */
const TURN_THRESHOLD = 0.1;

/** How the player moves and stands. */
export interface PlayerBody extends Moving {
  /** Height of the feet above the street. */
  y: number;
  py: number;
  yaw: number;
  pyaw: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  /** Units a second really covered along the ground in the last step, walls included. */
  speed: number;
}

/** Puts a body at rest on the ground. */
export function placeBody(o: PlayerBody, at: Point, yaw: number): void {
  o.x = at.x;
  o.y = 0;
  o.z = at.z;
  o.yaw = yaw;
  o.vx = o.vy = o.vz = o.speed = 0;
  o.grounded = true;
  markBody(o);
}

/** Remembers the current pose as the previous one; call at the start of a step. */
export function markBody(o: PlayerBody): void {
  markPrevious(o);
  o.py = o.y;
  o.pyaw = o.yaw;
}

/**
 * Runs along the ground: eases toward the wanted velocity, slides along what is in the way and turns.
 * heading: the camera's yaw. At 0 it looks along -z, so "forward" runs to -z.
 */
export function run(o: PlayerBody, wish: MoveIntent, heading: number, world: CollisionWorld, dt: number): void {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const wishX = wish.x * cos + wish.z * sin;
  const wishZ = wish.z * cos - wish.x * sin;

  const top = wish.sprint ? tune.sprint_speed : tune.walk_speed;
  const slowing = Math.hypot(wishX, wishZ) * top < Math.hypot(o.vx, o.vz);
  const ease = 1 - Math.exp(-(slowing ? tune.player_decel : tune.player_accel) * dt);
  o.vx += (wishX * top - o.vx) * ease;
  o.vz += (wishZ * top - o.vz) * ease;

  const fromX = o.x;
  const fromZ = o.z;
  const freeX = o.x + o.vx * dt;
  const freeZ = o.z + o.vz * dt;
  world.move(o, o.vx * dt, o.vz * dt, PLAYER_RADIUS, o.y + STEP_UP);
  stopInto(o, o.x - freeX, o.z - freeZ);
  o.speed = Math.hypot(o.x - fromX, o.z - fromZ) / dt;

  if (Math.hypot(wishX, wishZ) > TURN_THRESHOLD) turnToward(o, Math.atan2(wishX, wishZ), tune.turn_rate, dt);
  if (o.grounded) followGround(o, world, dt);
}

/** Walks up and down kerbs and steps; over a higher edge, the ground is gone. */
function followGround(o: PlayerBody, world: CollisionWorld, dt: number): void {
  const ground = world.groundAt(o.x, o.z, o.y + STEP_UP);
  if (o.y - ground > STEP_UP) o.grounded = false;
  else o.y += clamp(ground - o.y, -CLIMB * dt, CLIMB * dt);
}

/** Takes away the speed into a wall and keeps the speed along it. pushX, pushZ: how the wall moved the body. */
function stopInto(o: PlayerBody, pushX: number, pushZ: number): void {
  const push = Math.hypot(pushX, pushZ);
  if (push < 1e-9) return;
  const nx = pushX / push;
  const nz = pushZ / push;
  const into = o.vx * nx + o.vz * nz;
  if (into >= 0) return;
  o.vx -= into * nx;
  o.vz -= into * nz;
}

/** Leaves the ground, just fast enough to reach the tuned height. Does nothing in the air. */
export function jump(o: PlayerBody): boolean {
  if (!o.grounded) return false;
  o.grounded = false;
  o.vy = Math.sqrt(2 * tune.gravity * tune.jump_height);
  return true;
}

/** Falls. Returns true in the step that lands. */
export function fall(o: PlayerBody, world: CollisionWorld, dt: number): boolean {
  if (o.grounded) return false;
  const reach = o.y + STEP_UP;
  // Exact for a steady pull, so the height does not depend on the length of a step.
  o.y += o.vy * dt - 0.5 * tune.gravity * dt * dt;
  o.vy -= tune.gravity * dt;
  if (o.vy > 0) return false;
  const ground = world.groundAt(o.x, o.z, reach);
  if (o.y > ground) return false;
  o.y = ground;
  o.vy = 0;
  o.grounded = true;
  return true;
}

/** Seconds a jump lasts. */
export const airTime = (): number => 2 * Math.sqrt((2 * tune.jump_height) / tune.gravity);
