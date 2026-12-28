import type { GameContext } from '../core/context';
import { lerp } from '../core/math';
import { DUST, STARS } from '../effects/Particles';
import type { Npc } from './types';

/** Units a second along the ground and upward, for the weakest and the strongest hit. */
const AWAY = [5, 24] as const;
const UP = [4, 13] as const;
/** Lower than for the player: who is batted sails. */
const GRAVITY = 14;
/** Seconds after which whoever is still in the air is gone, far beyond the roofs. */
const OUT_OF_THE_PARK = 1.6;
/** A wall stops those who fly lower than this. */
const WALL_HEIGHT = 3;
/** Who lands faster than this, bounces. */
const BOUNCE_SPEED = 3.5;

/** Sends somebody off in a direction. power: 0 to 1; its square counts, so a full charge pays. */
export function launch(n: Npc, yaw: number, power: number): void {
  const force = power * power;
  const away = lerp(...AWAY, force);
  n.vx = Math.sin(yaw) * away;
  n.vz = Math.cos(yaw) * away;
  n.vy = lerp(...UP, force);
}

/** One step through the air. False once they lie on the street, or have gone for good. */
export function fly(game: GameContext, n: Npc, dt: number): boolean {
  const { nav, particles, sound } = game;
  const x = n.x + n.vx * dt;
  const z = n.z + n.vz * dt;
  if (n.lift < WALL_HEIGHT && nav.blocked(x, z) && !nav.blocked(n.x, n.z)) {
    n.vx *= -0.4;
    n.vz *= -0.4;
    particles.puff(n.x, n.lift + 0.8, n.z, 6, DUST, 2, 0.25, 0.4);
  } else {
    n.x = x;
    n.z = z;
  }
  n.vy -= GRAVITY * dt;
  n.lift += n.vy * dt;
  if (n.t % 0.08 < dt) particles.puff(n.x, n.lift + 0.8, n.z, 1, DUST, 0.5, 0.28, 0.5);

  const overRoof = n.vy < 0 && n.lift < WALL_HEIGHT && nav.blocked(n.x, n.z);
  if (n.t > OUT_OF_THE_PARK || overRoof) {
    // A twinkle in the distance.
    particles.puff(n.x, Math.max(1, n.lift + 0.8), n.z, 10, STARS, 3, 0.4, 0.6);
    if (overRoof) sound.poof();
    n.gone = true;
    return false;
  }
  if (n.lift > 0) return true;

  n.lift = 0;
  particles.puff(n.x, 0.1, n.z, 8, DUST, 2, 0.25, 0.45);
  sound.step(true);
  if (-n.vy > BOUNCE_SPEED) {
    n.vy *= -0.4;
    n.vx *= 0.5;
    n.vz *= 0.5;
    return true;
  }
  n.vx = n.vz = n.vy = 0;
  return false;
}
