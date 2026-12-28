import { tune } from '../config/tuning';
import { markPrevious, turnToward, type Moving, type Point } from '../core/math';
import type { MoveIntent } from '../input/InputController';
import { resolveCollisions } from '../world/NavGrid';
import type { Box } from '../world/types';

const RADIUS = 0.5;
/** The street is flat. */
const GROUND = 0;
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

export interface Surroundings {
  boxes: readonly Box[];
  solids: readonly (Point & { r: number })[];
  bounds: Box;
}

/** Puts a body at rest on the ground. */
export function placeBody(o: PlayerBody, at: Point, yaw: number): void {
  o.x = at.x;
  o.y = GROUND;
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
export function run(o: PlayerBody, wish: MoveIntent, heading: number, around: Surroundings, dt: number): void {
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
  const freeX = (o.x += o.vx * dt);
  const freeZ = (o.z += o.vz * dt);
  resolveCollisions(o, RADIUS, around.boxes, around.solids, around.bounds);
  stopInto(o, o.x - freeX, o.z - freeZ);
  o.speed = Math.hypot(o.x - fromX, o.z - fromZ) / dt;

  if (Math.hypot(wishX, wishZ) > TURN_THRESHOLD) turnToward(o, Math.atan2(wishX, wishZ), tune.turn_rate, dt);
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
export function fall(o: PlayerBody, dt: number): boolean {
  if (o.grounded) return false;
  // Exact for a steady pull, so the height does not depend on the length of a step.
  o.y += o.vy * dt - 0.5 * tune.gravity * dt * dt;
  o.vy -= tune.gravity * dt;
  if (o.y > GROUND || o.vy > 0) return false;
  o.y = GROUND;
  o.vy = 0;
  o.grounded = true;
  return true;
}

/** Seconds a jump lasts. */
export const airTime = (): number => 2 * Math.sqrt((2 * tune.jump_height) / tune.gravity);
