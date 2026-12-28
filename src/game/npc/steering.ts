import type { GameContext } from '../core/context';
import { TAU, turnToward } from '../core/math';
import { DUST } from '../effects/Particles';
import { resolveCollisions } from '../world/NavGrid';
import { BOUNDS } from '../world/types';
import type { Npc } from './types';

const RADIUS = 0.42;
const HEADINGS = 20;
const PROBES = [0.6, 1.2, 2, 3, 4.4, 6] as const;

/** Picks where to run: away from the player (ax, az), toward open ground, without spinning about. */
export function chooseHeading({ nav, random }: GameContext, n: Npc, ax: number, az: number, distance: number): void {
  const fear = distance < 5 ? 2.1 : 1.2;
  let best = -99;
  let heading = n.dir;
  for (let i = 0; i < HEADINGS; i++) {
    const angle = (i / HEADINGS) * TAU;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    let clear = 0;
    for (const d of PROBES) {
      if (nav.blocked(n.x + sin * d, n.z + cos * d)) break;
      clear = d;
    }
    if (!clear) continue;
    const value = (sin * ax + cos * az) * fear + clear * 0.3 + Math.cos(angle - n.dir) * 0.5 + random.next() * 0.35;
    if (value > best) {
      best = value;
      heading = angle;
    }
  }
  n.dir = heading;
}

/** Moves along the heading, bumping into things, with dust and footsteps. */
export function walk({ street, events, particles, player, sound }: GameContext, n: Npc, speed: number, dt: number) {
  const ease = Math.min(1, 12 * dt);
  n.vx += (Math.sin(n.dir) * speed - n.vx) * ease;
  n.vz += (Math.cos(n.dir) * speed - n.vz) * ease;
  const { x, z } = n;
  n.x += n.vx * dt;
  n.z += n.vz * dt;
  resolveCollisions(n, RADIUS, street.boxes, events.solids, BOUNDS);
  n.stuck = Math.hypot(n.x - x, n.z - z) < speed * dt * 0.3 ? n.stuck + dt : 0;
  turnToward(n, Math.atan2(n.vx, n.vz), 14, dt);
  n.foot -= dt;
  if (n.foot < 0) {
    n.foot = 0.17;
    particles.puff(n.x, 0.1, n.z, 1, DUST, 0.7, 0.16, 0.4);
    if (Math.hypot(n.x - player.x, n.z - player.z) < 12) sound.step(false);
  }
}
