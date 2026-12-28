import type { Person } from '../characters/Person';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import type { Point } from '../core/math';
import { DUST } from '../effects/Particles';
import { BOUNDS } from '../world/types';
import { fall, jump, markBody, placeBody, run, type PlayerBody, type Surroundings } from './movement';
import { PlayerAnimation } from './PlayerAnimation';

export const PLAYER_START: Point = { x: -21.4, z: 0.6 };
/** A swing pressed this many seconds early still counts. */
const SWING_BUFFER = 0.18;
/** The share of the swing in which the broom can tag. */
const TAG_WINDOW = 0.85;
/** A jump pressed this many seconds before landing still counts. */
const JUMP_BUFFER = 0.1;
/** Ground covered between two footsteps. */
const STRIDE = 1.75;

/**
 * The player: turns what is wanted into movement, jumps and swings of a very forgiving broom.
 * movement.ts holds the physics, PlayerAnimation the poses.
 */
export class Player implements PlayerBody {
  x = 0;
  y = 0;
  z = 0;
  px = 0;
  py = 0;
  pz = 0;
  yaw = 0;
  pyaw = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  grounded = true;
  speed = 0;
  /** Seconds into the swing, or -1. */
  swing = -1;
  /** How many this swing has caught. */
  caught = 0;
  /** Seconds left of the current expression. */
  glad = 0;

  private body: Person | null = null;
  private cooldown = 0;
  /** Seconds for which the last press of each still counts. */
  private swingWish = 0;
  private jumpWish = 0;
  private stride = 0;
  private readonly animation = new PlayerAnimation();
  private readonly around: Surroundings = { boxes: [], solids: [], bounds: BOUNDS };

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
    // The last one to use this body may have left another face on it.
    this.body.mood('calm');
    placeBody(this, at, yaw);
    this.animation.reset();
    this.swing = -1;
    this.caught = this.glad = 0;
    this.cooldown = this.swingWish = this.jumpWish = this.stride = 0;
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

  /** Notes the presses. Called even while the game holds still on a hit, so none is lost. */
  listen(): void {
    const { input } = this.game;
    if (input.pressed('swing')) this.swingWish = SWING_BUFFER;
    if (input.pressed('jump')) this.jumpWish = JUMP_BUFFER;
  }

  step(dt: number): void {
    markBody(this);
    this.stepMovement(dt);
    this.stepSwing(dt);
    if (this.glad > 0) {
      this.glad -= dt;
      if (this.glad <= 0) this.person.mood('calm');
    }
    this.person.ghost.visible = true;
    this.person.update(dt);
  }

  private stepMovement(dt: number): void {
    const { input, cameraRig, street, events } = this.game;
    const wish = input.move;
    this.around.boxes = street.boxes;
    this.around.solids = events.solids;
    run(this, wish, cameraRig.heading, this.around, dt);

    if (this.jumpWish > 0 && jump(this)) this.jumpWish = 0;
    this.jumpWish -= dt;
    if (fall(this, dt)) this.land();

    const top = wish.sprint ? tune.sprint_speed : tune.walk_speed;
    this.animation.step(this.person, this, Math.hypot(wish.x, wish.z) * top);
    this.stepFeet(dt);
  }

  private land(): void {
    const { particles, sound } = this.game;
    particles.puff(this.x, 0.1, this.z, 6, DUST, 1.6, 0.2, 0.45);
    sound.step(true);
    this.stride = STRIDE;
  }

  /** Dust and footsteps, by the ground covered. */
  private stepFeet(dt: number): void {
    if (!this.grounded) return;
    const { particles, sound } = this.game;
    this.stride -= dt * this.speed;
    if (this.speed <= 1 || this.stride >= 0) return;
    this.stride = STRIDE;
    particles.puff(this.x, 0.1, this.z, 2, DUST, 0.9, 0.18, 0.45);
    sound.step(true);
  }

  private stepSwing(dt: number): void {
    const { crowd } = this.game;
    this.cooldown -= dt;
    if (this.swingWish > 0 && this.cooldown <= 0) this.startSwing();
    this.swingWish -= dt;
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
    this.swingWish = 0;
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
