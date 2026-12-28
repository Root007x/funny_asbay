import type { Person } from '../characters/Person';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import { clamp, markPrevious, turnToward, type Moving, type Point } from '../core/math';
import { DUST } from '../effects/Particles';
import { resolveCollisions } from '../world/NavGrid';
import { BOUNDS } from '../world/types';

export const PLAYER_START: Point = { x: -21.4, z: 0.6 };
const RADIUS = 0.5;
/** A swing pressed this many seconds early still counts. */
const SWING_BUFFER = 0.18;
/** The share of the swing in which the broom can tag. */
const TAG_WINDOW = 0.85;
/** The speed the run clip was drawn for. */
const RUN_CLIP_SPEED = 8.4;
/** Ground covered between two footsteps. */
const STRIDE = 1.75;

/** The player: moves by the input, turns toward it, and swings a very forgiving broom. */
export class Player implements Moving {
  x = 0;
  z = 0;
  px = 0;
  pz = 0;
  yaw = 0;
  vx = 0;
  vz = 0;
  /** Seconds into the swing, or -1. */
  swing = -1;
  /** How many this swing has caught. */
  caught = 0;
  /** Seconds left of the current expression. */
  glad = 0;

  private body: Person | null = null;
  private cooldown = 0;
  private buffered = 0;
  private stride = 0;

  constructor(private readonly game: GameContext) {}

  /** The player's body; only absent between two runs. */
  get person(): Person {
    if (!this.body) throw new Error('The player is not on the street.');
    return this.body;
  }

  /** Steps onto the street, forgetting the last run. */
  enter(at: Point, yaw: number): void {
    this.leave();
    this.body = this.game.people.borrow('player');
    Object.assign(this, { x: at.x, z: at.z, yaw, vx: 0, vz: 0, swing: -1, caught: 0, glad: 0 });
    this.cooldown = this.buffered = this.stride = 0;
    markPrevious(this);
  }

  leave(): void {
    if (this.body) this.game.people.giveBack(this.body);
    this.body = null;
  }

  /** Celebrates for a moment. */
  rejoice(cheerSeconds: number, gladSeconds: number): void {
    this.person.overlay('cheer', cheerSeconds);
    this.person.mood('happy');
    this.glad = gladSeconds;
  }

  step(dt: number): void {
    markPrevious(this);
    this.move(dt);
    this.stepSwing(dt);
    if (this.glad > 0) {
      this.glad -= dt;
      if (this.glad <= 0) this.person.mood('calm');
    }
    this.person.ghost.visible = true;
    this.person.update(dt);
  }

  private move(dt: number): void {
    const { input, street, events, particles, sound } = this.game;
    const { move } = input;
    const ease = 1 - Math.exp(-tune.player_accel * dt);
    this.vx += (move.x * tune.player_speed - this.vx) * ease;
    this.vz += (move.z * tune.player_speed - this.vz) * ease;
    const { x, z } = this;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    resolveCollisions(this, RADIUS, street.boxes, events.solids, BOUNDS);

    const speed = Math.hypot(this.x - x, this.z - z) / dt;
    if (Math.hypot(move.x, move.z) > 0.1) turnToward(this, Math.atan2(move.x, move.z), 13, dt);
    this.person.play(speed > 1 ? 'run' : 'idle', 0.12);
    if (this.person.now === 'run') this.person.action('run').timeScale = clamp(speed / RUN_CLIP_SPEED, 0.5, 1.4);

    this.stride -= dt * speed;
    if (speed > 1 && this.stride < 0) {
      this.stride = STRIDE;
      particles.puff(this.x, 0.1, this.z, 2, DUST, 0.9, 0.18, 0.45);
      sound.step(true);
    }
  }

  private stepSwing(dt: number): void {
    const { crowd, input } = this.game;
    this.cooldown -= dt;
    this.buffered -= dt;
    if (input.pressed('Space')) this.buffered = SWING_BUFFER;
    if (this.buffered > 0 && this.cooldown <= 0) this.startSwing();
    if (this.swing < 0) return;

    this.swing += dt;
    if (this.swing < tune.swing_time * TAG_WINDOW) this.caught += crowd.tagAround(this, tune.tag_radius);
    if (this.swing > tune.swing_time) {
      this.swing = -1;
      if (this.caught) this.rejoice(0.75, 1);
      else this.glad = 0.2;
    }
  }

  /** Turns to whoever is nearest and sweeps all round. */
  private startSwing(): void {
    const { crowd, events, sound } = this.game;
    this.buffered = 0;
    this.cooldown = tune.swing_time;
    this.swing = 0;
    this.caught = 0;

    const near = crowd.nearest();
    if (near && near.distance < tune.tag_radius * 1.8) {
      this.yaw = Math.atan2(near.npc.x - this.x, near.npc.z - this.z);
      const pull = Math.min(3, near.distance) * 1.2;
      this.vx += Math.sin(this.yaw) * pull;
      this.vz += Math.cos(this.yaw) * pull;
    } else {
      const { goal } = events;
      const inReach = goal && Math.hypot(goal.x - this.x, goal.z - this.z) < tune.event_reach * 1.4;
      if (inReach && goal.act === 'swing') this.yaw = Math.atan2(goal.x - this.x, goal.z - this.z);
    }

    this.person.overlay('swing', tune.swing_time);
    this.person.mood('angry');
    sound.swing();
    events.swing();
    // Event people cannot be caught: they only jump.
    for (const a of events.actors) {
      const close = Math.hypot(a.x - this.x, a.z - this.z) < tune.tag_radius;
      if (a.leave === undefined && close) a.body.overlay('shock', 0.6);
    }
  }
}
