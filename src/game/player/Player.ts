import type { Person } from '../characters/Person';
import { tune } from '../config/tuning';
import type { GameContext } from '../core/context';
import { lerp, turnToward, type Point } from '../core/math';
import { DUST, STARS } from '../effects/Particles';
import { fall, jump, markBody, placeBody, run, type PlayerBody } from './movement';
import { PlayerAnimation } from './PlayerAnimation';
import { PlayerAttack, type AttackKind, type AttackPhase } from './PlayerAttack';

export const PLAYER_START: Point = { x: -21.4, z: 0.6 };
/** The share of a light attack in which the broom can tag. */
const TAG_WINDOW = 0.85;
/** Seconds after its strike in which a heavy attack still hits. */
const BAT_WINDOW = 0.12;
/** A jump pressed this many seconds before landing still counts. */
const JUMP_BUFFER = 0.1;
/** Ground covered between two footsteps. */
const STRIDE = 1.75;
/** How hard the picture shakes when a heavy attack strikes, without and with full power. */
const HEAVY_SHAKE = [0.06, 0.24] as const;
/** Units a second of the step into the shot. */
const STEP_IN = 3;
/** A shot takes aim at people this many times its reach away. */
const AIM_REACH = 1.5;

/**
 * The player: turns what is wanted into movement, jumps and attacks with a very forgiving broom.
 * movement.ts holds the physics, PlayerAttack the attacks, PlayerAnimation the poses.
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
  /** The attack being made. Listen with attack.on() to react to one. */
  readonly attack = new PlayerAttack();
  /** How many this light attack has caught. */
  caught = 0;
  /** Seconds left of the current expression. */
  glad = 0;

  private body: Person | null = null;
  /** The number of the current swing, so that one swing lands only once on each. */
  private swings = 0;
  /** Seconds for which the last press still counts. */
  private jumpWish = 0;
  private stride = 0;
  /** Seconds for which the bat still hits. */
  private batting = 0;
  /** Where a shot goes; null: where the camera looks. */
  private aim: number | null = null;
  private readonly animation = new PlayerAnimation();

  /** The wanted movement, slowed by a heavy attack. One object, filled anew each step. */
  private readonly wish = { x: 0, z: 0, sprint: false };

  constructor(private readonly game: GameContext) {
    this.attack.on((phase, kind) => this.onAttack(phase, kind));
  }

  /** Seconds into a light attack, the swing that tags and scores, or -1. */
  get swing(): number {
    return this.attack.state === 'LIGHT_ATTACK' ? this.attack.elapsed : -1;
  }

  /** The player's body; only absent between two runs. */
  get person(): Person {
    if (!this.body) throw new Error('The player is not on the street.');
    return this.body;
  }

  /** Whether there is a player to see: not between two runs. */
  get onStreet(): boolean {
    return this.body !== null;
  }

  /** Steps onto the street, forgetting the last run. */
  enter(at: Point, yaw: number): void {
    this.leave();
    this.body = this.game.people.borrow('player');
    // The last one to use this body may have left another face on it.
    this.body.mood('calm');
    placeBody(this, at, yaw);
    this.animation.reset();
    this.attack.reset();
    this.caught = this.glad = 0;
    this.jumpWish = this.stride = this.batting = 0;
    this.aim = null;
  }

  leave(): void {
    if (this.body) this.game.people.giveBack(this.body);
    this.body = null;
  }

  /** Celebrates for a moment. */
  rejoice(cheerSeconds: number, gladSeconds: number): void {
    this.person.overlay('cheer', cheerSeconds, { fade: 0.08 });
    this.person.mood('happy');
    this.glad = gladSeconds;
  }

  /** Notes the presses. Called even while the game holds still on a hit, so none is lost. */
  listen(): void {
    const { input } = this.game;
    // Both at once: the quick one.
    if (input.pressed('lightAttack')) this.attack.request('LIGHT_ATTACK');
    else if (input.pressed('heavyAttack')) this.attack.request('HEAVY_ATTACK');
    this.attack.hold(input.charging);
    if (input.pressed('jump')) this.jumpWish = JUMP_BUFFER;
  }

  step(dt: number): void {
    markBody(this);
    this.stepMovement(dt);
    this.stepAttack(dt);
    if (this.glad > 0) {
      this.glad -= dt;
      if (this.glad <= 0) this.person.mood('calm');
    }
    this.person.ghost.visible = true;
    this.person.update(dt);
  }

  private stepMovement(dt: number): void {
    const { input, cameraRig, street } = this.game;
    const { wish } = this;
    const { state } = this.attack;
    const batting = state === 'HEAVY_CHARGE' || state === 'HEAVY_ATTACK';
    const pace = !batting ? 1 : state === 'HEAVY_CHARGE' ? tune.heavy_charge_pace : tune.heavy_attack_pace;
    const { x, z, sprint } = input.move;
    wish.x = x * pace;
    wish.z = z * pace;
    wish.sprint = sprint;
    const { yaw } = this;
    run(this, wish, cameraRig.heading, street.collision, dt);
    if (batting) {
      // The shot goes at somebody near, or else where the camera looks, whichever way the feet go.
      this.yaw = yaw;
      turnToward(this, this.aim ?? cameraRig.heading + Math.PI, tune.turn_rate, dt);
    }

    if (this.jumpWish > 0 && jump(this)) this.jumpWish = 0;
    this.jumpWish -= dt;
    if (fall(this, street.collision, dt)) this.land();

    const top = wish.sprint ? tune.sprint_speed : tune.walk_speed;
    this.animation.step(this.person, this, Math.hypot(wish.x, wish.z) * top);
    this.stepFeet(dt);
  }

  private land(): void {
    const { particles, sound } = this.game;
    particles.puff(this.x, 0.1, this.z, 6, DUST, 1.6, 0.2, 0.45);
    sound.step(true);
    this.stride = STRIDE;
    this.animation.land(this.person);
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

  private stepAttack(dt: number): void {
    this.attack.step(dt);
    if (this.batting > 0) {
      this.batting -= dt;
      this.caught += this.game.crowd.bat(this, tune.heavy_attack_reach, this.attack.power, this.swings);
    }
    const { swing } = this;
    if (swing < 0 || swing >= tune.light_attack_time * TAG_WINDOW) return;
    this.caught += this.game.crowd.tagAround(this, tune.tag_radius, this.swings);
  }

  private onAttack(phase: AttackPhase, kind: AttackKind): void {
    if (phase === 'end') {
      if (this.caught) this.rejoice(0.75, 1);
      else this.glad = 0.2;
    }
    if (kind === 'HEAVY_ATTACK') this.onHeavy(phase);
    else if (phase === 'start') {
      this.startLight();
      this.game.rallies.throwShoe();
    }
  }

  /**
   * A cricket shot: the broom goes up like a bat while the button is held, and swings for six when it is let go.
   * Whoever is in front of it flies, the farther the longer it was charged.
   */
  private onHeavy(phase: AttackPhase): void {
    const { attack, person, animation } = this;
    const { events, feedback, particles, sound } = this.game;
    const aheadX = Math.sin(this.yaw);
    const aheadZ = Math.cos(this.yaw);
    switch (phase) {
      case 'charge':
        this.caught = 0;
        this.aim = null;
        person.mood('angry');
        animation.charge(person, tune.heavy_charge_time);
        break;
      case 'charged':
        animation.charged(person);
        sound.charged();
        particles.puff(this.x, this.y + 2.2, this.z, 6, STARS, 1.6, 0.12, 0.4);
        break;
      case 'start':
        animation.attack(person, 'HEAVY_ATTACK', tune.heavy_attack_time);
        sound.heavySwing(attack.power);
        this.stepIn();
        break;
      case 'strike':
        feedback.shake = Math.max(feedback.shake, lerp(...HEAVY_SHAKE, attack.power));
        sound.batKnock(attack.power);
        this.sparks(aheadX, aheadZ, attack.power);
        this.batting = BAT_WINDOW;
        this.swings++;
        events.swing();
        this.startleActors(tune.heavy_attack_reach);
        break;
      case 'end':
        animation.callOff(person);
    }
  }

  /** Takes aim at whoever is near and in front, and steps toward them. */
  private stepIn(): void {
    const near = this.game.crowd.nearest();
    let yaw = this.yaw;
    if (near && near.distance < tune.heavy_attack_reach * AIM_REACH) {
      const { npc } = near;
      const to = Math.atan2(npc.x - this.x, npc.z - this.z);
      if (Math.cos(to - yaw) > 0) this.aim = yaw = to;
    }
    this.vx += Math.sin(yaw) * STEP_IN;
    this.vz += Math.cos(yaw) * STEP_IN;
  }

  /** Event people cannot be caught: they only jump. */
  private startleActors(reach: number): void {
    for (const a of this.game.events.actors) {
      const close = Math.hypot(a.x - this.x, a.z - this.z) < reach;
      if (a.leave === undefined && close) a.body.overlay('shock', 0.6);
    }
  }

  /** Where the bat meets the ball. */
  private sparks(aheadX: number, aheadZ: number, power: number): void {
    const count = Math.round(lerp(3, 14, power));
    const speed = lerp(1.5, 4, power);
    this.game.particles.puff(this.x + aheadX, this.y + 0.8, this.z + aheadZ, count, STARS, speed, 0.15, 0.5, 5);
  }

  /** Turns to whoever is nearest and sweeps all round. */
  private startLight(): void {
    const { crowd, events, sound } = this.game;
    this.caught = 0;
    this.swings++;
    this.person.mood('angry');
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

    this.animation.attack(this.person, 'LIGHT_ATTACK', tune.light_attack_time);
    sound.swing();
    events.swing();
    this.startleActors(tune.tag_radius);
  }
}
