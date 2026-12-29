import { RANK } from '../dialogue/Speech';
import { CAST } from '../characters/cast';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import { clamp, markPrevious, TAU, turnToward } from '../core/math';
import { linesOf } from '../dialogue/leaders';
import { LINES } from '../dialogue/lines';
import { DUST, STARS } from '../effects/Particles';
import { BORDER } from '../world/districts/rallies';
import { CELL } from '../world/NavGrid';
import { fly } from './flight';
import { chooseHeading, walk } from './steering';
import type { Npc, NpcMode } from './types';

/** From how far a runner is heard. */
const CRY_RANGE = 16;

/** Seconds a caught character overacts before vanishing. */
const CAUGHT_SECONDS = 2.1;

/** Where the player is, as seen by one character. */
interface Sight {
  dx: number;
  dz: number;
  distance: number;
  /** The direction away from the player. */
  ax: number;
  az: number;
}

type Behaviour = (game: GameContext, n: Npc, dt: number, sight: Sight) => void;

/** Runners get a little faster the longer the run lasts. */
const speedUp = (game: GameContext) => 1 + Math.min(tune.npc_ramp_max, game.run.t * tune.npc_ramp);

const facePlayer = (n: Npc, { dx, dz }: Sight, rate: number, dt: number) =>
  turnToward(n, Math.atan2(-dx, -dz), rate, dt);

/** Gives up a hiding place, so somebody else may use it. */
export function leaveSpot(n: Npc): void {
  if (n.spot?.user === n) n.spot.user = null;
  n.spot = null;
}

/** Hiding, pretending or sneaking off: seen, and shocked about it. */
function startle(game: GameContext, n: Npc): void {
  if (n.mode === 'detected' || n.mode === 'running' || n.mode === 'hurt' || n.mode === 'caught') return;
  leaveSpot(n);
  n.mode = 'detected';
  n.t = 0;
  n.body.play('shock', 0.05, true);
  n.body.mood('shock');
  game.say(n, game.random.pick(LINES.notice), 0.9);
  game.sound.gasp();
  game.particles.puff(n.x, 1.9, n.z, 4, ['#ffffff', '#ffd23c'], 2.4, 0.13, 0.5, 5);
}

function flee(game: GameContext, n: Npc): void {
  const { random, crowd } = game;
  Object.assign(n, { mode: 'running', t: 0, run: 0, think: 0, away: 0, talk: 0.5 + random.next() });
  n.body.play(CAST[n.kind].gait, 0.08);
  n.body.mood('scared');
  if (game.run.t <= 20 || random.next() >= tune.leader_chance) return;
  // The leader is called, and everyone near panics too.
  game.say(n, LINES.leader, 1.9);
  n.talk = 2.6;
  for (const other of crowd.npcs) {
    const calm = other.mode === 'hiding' || other.mode === 'innocent';
    if (other !== n && calm && Math.hypot(other.x - n.x, other.z - n.z) < tune.leader_radius) startle(game, other);
  }
}

function goHide(game: GameContext, n: Npc): void {
  const spot = game.crowd.freeSpot(12, 40);
  if (!spot) return;
  leaveSpot(n);
  n.spot = spot;
  spot.user = n;
  n.flow = game.nav.flowTo(spot.x, spot.z);
  n.mode = 'returning';
  n.body.play('tired', 0.2);
  n.body.mood('sly');
  game.say(n, game.random.pick(LINES.tired), 1.5);
}

const hiding: Behaviour = (game, n, dt, sight) => {
  const { random } = game;
  const { spot } = n;
  n.peek += dt;
  if (spot) {
    const lean = clamp(Math.sin(n.peek * 1.5) * 1.8, 0, 1);
    n.x = spot.x + spot.px * lean;
    n.z = spot.z + spot.pz * lean;
  }
  n.body.lookX = Math.sin(n.peek * 2.3);
  facePlayer(n, sight, 5, dt);
  if (n.talk < 0 && sight.distance < 16) {
    game.say(n, random.pick(LINES.hide), 1.6);
    n.talk = 5 + random.next() * 5;
  }
  if (sight.distance < tune.notice_radius) startle(game, n);
};

const innocent: Behaviour = (game, n, dt, { dx, dz, distance }) => {
  const { random } = game;
  const watched = distance < 9;
  turnToward(n, watched ? Math.atan2(-dx, -dz) + 0.7 : 0.2, 4, dt);
  n.body.lookX = watched ? Math.sin(n.t * 5) : 0;
  if (n.talk < 0 && distance < 11) {
    game.say(n, random.pick(LINES.innocent), 2);
    n.talk = 3 + random.next() * 2;
  }
  if (distance < tune.bolt_radius) startle(game, n);
};

const detected: Behaviour = (game, n, dt, sight) => {
  facePlayer(n, sight, 16, dt);
  if (n.t <= tune.react_time / speedUp(game)) return;
  n.dir = Math.atan2(sight.ax, sight.az);
  flee(game, n);
};

const running: Behaviour = (game, n, dt, { ax, az, distance }) => {
  const { random, nav } = game;
  const { pace, zigzag } = CAST[n.kind];
  n.run += dt;
  n.think -= dt;
  const tired = n.run > tune.stamina;

  if (n.think < 0 || n.stuck > 0.25) {
    if (n.stuck > 0.25) {
      n.dir = random.next() * TAU;
      n.stuck = 0;
    }
    chooseHeading(game, n, ax, az, distance);
    n.think = 0.14 + random.next() * 0.12;
    if (zigzag) {
      const swerve = n.dir + (Math.sin(n.run * 6) > 0 ? 0.75 : -0.75);
      if (!nav.blocked(n.x + Math.sin(swerve) * 1.6, n.z + Math.cos(swerve) * 1.6)) n.dir = swerve;
    }
  }
  if (tired && n.body.now !== 'tired') {
    n.body.play('tired', 0.2);
    n.body.mood('dizzy');
    game.say(n, random.pick(LINES.tired), 1.6);
    n.talk = 3;
  }
  const effort = tired ? tune.tired_factor : n.run < 0.9 ? tune.panic_boost : 1;
  walk(game, n, tune.npc_speed * pace * speedUp(game) * effort, dt);
  if (n.talk < 0) {
    // Two cries in three are the league's own.
    const words = random.pick(++n.cries % 3 ? LINES.cry : linesOf(LINES.run, n.kind));
    game.say(n, words, 1.5, { rank: RANK.cry, range: CRY_RANGE });
    n.talk = 1.5 + random.next() * 1.5;
  }
  n.away = distance > tune.escape_radius ? n.away + dt : 0;
  if (n.away > 1.2) goHide(game, n);
};

/** Shoved back by the broom for a moment, then off again, as tired as before. */
const hurt: Behaviour = (game, n, dt, sight) => {
  const { nav } = game;
  facePlayer(n, sight, 16, dt);
  const push = tune.hurt_push * Math.max(0, 1 - n.t / tune.hurt_time) * dt;
  const x = n.x + sight.ax * push;
  const z = n.z + sight.az * push;
  if (!nav.blocked(x, z)) {
    n.x = x;
    n.z = z;
  }
  if (n.t <= tune.hurt_time) return;
  const ran = n.run;
  n.dir = Math.atan2(sight.ax, sight.az);
  flee(game, n);
  // No new burst of speed after a hit.
  n.run = Math.max(ran, 0.9);
};

/** Walks one step along the way in n.flow. False at its end. */
function followFlow(game: GameContext, n: Npc, speed: number, dt: number): boolean {
  const { nav } = game;
  const { flow } = n;
  if (!flow) return false;
  // The neighbouring cell with the shortest way left.
  const here = flow[nav.cellOf(n.x, n.z)];
  let shortest = here < 0 ? 1e9 : here;
  let next: [number, number] | null = null;
  for (let j = -1; j < 2; j++) {
    for (let i = -1; i < 2; i++) {
      const x = n.x + i * CELL;
      const z = n.z + j * CELL;
      const cell = nav.cellOf(x, z);
      if (cell >= 0 && flow[cell] >= 0 && flow[cell] < shortest) {
        shortest = flow[cell];
        next = [x, z];
      }
    }
  }
  if (!next) return false;
  n.dir = Math.atan2(next[0] - n.x, next[1] - n.z);
  walk(game, n, speed, dt);
  return true;
}

const returning: Behaviour = (game, n, dt, { distance }) => {
  const { spot } = n;
  if (!spot || !n.flow) return;
  const there = Math.hypot(spot.x - n.x, spot.z - n.z) < 0.8 || n.t > 40;
  if (there || !followFlow(game, n, tune.npc_speed * 0.62, dt)) {
    Object.assign(n, { x: spot.x, z: spot.z, vx: 0, vz: 0, mode: 'hiding', peek: 2.2, flow: null });
    n.body.play('peek', 0.2);
    n.body.mood('sly');
    return;
  }
  if (distance < tune.notice_radius) startle(game, n);
};

const border: Behaviour = (game, n, dt, { distance }) => {
  if (n.talk < 0) {
    game.say(n, game.random.pick(LINES.border), 1.8);
    n.talk = 4 + game.random.next() * 2;
  }
  const there = n.x > BORDER.x - 1.8 || n.t > 30;
  if (there || !followFlow(game, n, tune.npc_speed * 0.75, dt)) {
    Object.assign(n, { mode: 'pleading', t: 0, vx: 0, vz: 0, flow: null, talk: 0.4 });
    n.body.play('weep', 0.2);
    n.body.mood('scared');
    return;
  }
  if (distance < tune.notice_radius) startle(game, n);
};

const pleading: Behaviour = (game, n, dt, { distance }) => {
  turnToward(n, Math.PI / 2, 8, dt);
  if (n.talk < 0) {
    game.say(n, game.random.pick(LINES.plead), 2.2);
    n.talk = 3.5 + game.random.next() * 2;
  }
  // Too taken up with the gate to notice anybody until they are close.
  if (distance < tune.bolt_radius) return startle(game, n);
  if (n.t <= 12) return;
  goHide(game, n);
};

const caught: Behaviour = (game, n, dt, sight) => {
  const { particles, sound, random } = game;
  if (n.reaction === 'batted') {
    if (fly(game, n, dt) || n.gone) return;
    // Back on their feet, with their head still spinning.
    n.reaction = 'twirl';
    n.t = 0;
    n.body.play('twirl', 0.1, true);
  }
  const flying = n.reaction === 'fly';
  if (n.t > 0.95 && !n.excused) {
    n.excused = true;
    game.say(n, random.pick(linesOf(LINES.excuse, n.kind)), 2.1);
  }
  if (!flying) {
    if (n.reaction === 'beg') facePlayer(n, sight, 8, dt);
    else turnToward(n, n.yaw, 8, dt);
    if (n.t % 0.3 < dt) particles.puff(n.x, 2.1, n.z, 1, STARS, 1.6, 0.13, 0.6);
  } else if (n.t % 0.1 < dt && n.t < 1.6) {
    particles.puff(n.x, n.t * 11, n.z, 1, DUST, 0.6, 0.3, 0.6);
  }
  if (n.t <= CAUGHT_SECONDS) return;
  if (flying) {
    particles.puff(n.x, 0.2, n.z, 3, STARS, 2, 0.12, 0.5);
  } else {
    particles.puff(n.x, 0.8, n.z, 12, ['#ffffff', '#f1dcb4', '#ffe9ec'], 2.4, 0.42, 0.55);
    sound.poof();
  }
  n.gone = true;
};

const BEHAVIOURS: Record<NpcMode, Behaviour> = {
  hiding,
  innocent,
  detected,
  running,
  hurt,
  returning,
  border,
  pleading,
  caught,
};

export function stepNpc(game: GameContext, n: Npc, dt: number): void {
  const { player } = game;
  markPrevious(n);
  n.plift = n.lift;
  n.t += dt;
  n.born += dt;
  n.talk -= dt;
  const dx = n.x - player.x;
  const dz = n.z - player.z;
  const distance = Math.hypot(dx, dz) || 0.01;
  BEHAVIOURS[n.mode](game, n, dt, { dx, dz, distance, ax: dx / distance, az: dz / distance });
  n.body.root.scale.setScalar(Math.min(1, n.born * 5));
  n.body.update(dt);
}
