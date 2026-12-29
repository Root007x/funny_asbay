import type { NpcCharacter } from '../characters/npc/NpcCharacter';
import { GESTURE_NAMES, type GestureName } from '../characters/npc/gestures';
import type { NpcState } from '../characters/npc/types';
import type { AiState } from '../config/npcAi';
import type { PersonalityProfile, Range } from '../config/npcPersonality';
import { clamp, lerpAngle } from '../core/math';
import type { Rng } from '../core/random';
import { pickWeighted } from '../population/SpawnPlaces';
import type { Peek } from './Hideout';
import type { NpcAiContext } from './types';

/** Seconds that somebody who got away shows it. */
const RELIEF = 2.4;
/** The player is near enough for a panic on the run within the first, and within both for the wildest. */
const NEAR = 4;
const NEAR_WILD = 7;
/** Seconds of a panic on the run, and between two, for somebody of no and of the wildest intensity. */
const WILD_TIME: Range = [0.7, 2.2];
const TAME_TIME: Range = [5, 1];
/** Between any two of these they just run for at least so many seconds. */
const PLAIN = 0.5;
/** They look back only for a player who is at least this far round, in radians. */
const BEHIND = 1.7;
/** A head follows a player who passes behind it on the same side up to here. */
const ROUND = 2.4;
/** How far a glance goes, and how long it takes. */
const GLANCE: Range = [0.35, 1.05];
const GLANCE_TIME: Range = [0.5, 1.5];
/** How deep and how fast they breathe, rested and out of breath; and how fast they get there and back. */
const BREATH: Range = [0.014, 0.05];
const BREATH_RATE: Range = [0.28, 1.1];
const TIRING = 0.22;
const RECOVERY = 0.1;
const SWAY = 0.014;
const SHIVER = 0.075;
/** Nobody tips over farther than this. */
const MOST_LEAN = 0.32;

/** A look round the end of a cover: how far they turn the head, lift the chin and lean out. */
const PEEK_TURN = 0.75;
const PEEK_UP = -0.25;
const PEEK_LEAN = 0.24;

const between = ([a, b]: Range, k: number) => a + (b - a) * k;

export interface MannersParts {
  character: NpcCharacter;
  profile: Readonly<PersonalityProfile>;
  /** Chances for this alone, so that a gesture never changes where somebody runs. */
  random: Rng;
}

/**
 * How one person carries themselves: it reads what is on their mind and how they move, and chooses gestures, glances,
 * faces and which clip shows their run, all by their PersonalityProfile. It changes no state and moves no body.
 */
export class Manners {
  readonly profile: Readonly<PersonalityProfile>;
  /** This person's own speeds, against how the clips were drawn. */
  readonly pace: Readonly<Record<'idle' | 'walk' | 'run', number>>;
  /** The clip that shows a run at the moment. */
  style: NpcState = 'RUN';

  private readonly character: NpcCharacter;
  private readonly random: Rng;
  private was: AiState | null = null;
  /** Seconds until the next gesture and the next glance or look back, and until the end of a glance. */
  private nextGesture: number;
  private nextLook: number;
  private lookLeft = 0;
  /** Until arms go up on the run, and until the clip of the run changes back. */
  private nextPanic = 0;
  private styleLeft = 0;
  private relief = 0;
  private peek: Peek = null;
  /** What they do beside a hiding place before they crouch. */
  private entrance: GestureName | null = null;
  /** 0 rested, 1 out of breath. */
  private effort = 0;
  /** The side on which the head follows the player. */
  private side: 1 | -1 = 1;

  constructor({ character, profile, random }: MannersParts) {
    this.character = character;
    this.profile = profile;
    this.random = random;
    const own = () => 1 + (random() * 2 - 1) * profile.variation;
    const { idleSpeed, walkSpeed, runSpeed, panicIntensity } = profile;
    this.pace = { idle: idleSpeed * own(), walk: walkSpeed * own(), run: runSpeed * own() };
    // Not everybody begins with the same pause.
    this.nextGesture = this.pause(profile.gestures) * random();
    this.nextLook = this.pause(profile.glances) * random();
    const { animation } = character;
    Object.assign(animation.tempo, { IDLE: this.pace.idle, HIDE: this.pace.idle, PANIC: 0.8 + 0.45 * panicIntensity });
    animation.moveAt(null);
  }

  /** Seconds until they start, this time. */
  delay(): number {
    return between(this.profile.reactionDelay, this.random());
  }

  /** Whether they turn the wrong way now. */
  errs(): boolean {
    const { wrongWay } = this.profile.turning;
    return wrongWay > 0 && this.random() < wrongWay;
  }

  /** Only NpcBrain calls it, once in every step, after the state and the body. */
  update(dt: number, context: NpcAiContext): void {
    // On the way to a hiding place all is as on the run.
    const state = context.state === 'HIDE' && context.hideout.onTheWay ? 'FLEE' : context.state;
    if (state !== this.was) this.arrive(state, context);
    this.carry(dt, state, context);
    this.makeAnEntrance(context);
    if (state === 'IDLE' || state === 'PATROL') this.idle(dt, context);
    else if (state === 'ALERT') this.stare(context);
    else if (state === 'FLEE') this.run(dt, context);
    else if (state === 'HIDE') this.lurk(context);
  }

  // ---- Private

  /** Lets go of the last state and takes on the next. */
  private arrive(state: AiState | null, { senses, wait }: NpcAiContext): void {
    const { character, profile, was, random } = this;
    const { body } = character;
    this.was = state;
    this.style = 'RUN';
    this.relief = this.lookLeft = 0;
    this.peek = null;
    body.settle();
    character.lookX = 0;
    character.expression = state === 'ALERT' || state === 'REACT' ? profile.faces.notice : null;
    body.manner.shiver = state === 'PANIC' ? SHIVER * profile.panicIntensity : 0;
    if (state === 'HIDE') body.manner.shiver = SHIVER * 0.5 * profile.panicIntensity;
    if (state === 'ALERT' && wait > 0 && profile.noticeGesture) body.perform(profile.noticeGesture);
    // Between standing and walking the pauses run on, or whoever walks often would never get to it.
    if ((state === 'IDLE' || state === 'PATROL') && was !== null && was !== 'IDLE' && was !== 'PATROL') {
      this.nextGesture = this.pause(profile.gestures) * (0.4 + 0.6 * random());
      this.nextLook = this.pause(profile.glances) * (0.4 + 0.6 * random());
    }
    if (state === 'IDLE' && (was === 'FLEE' || was === 'HIDE') && senses.attentive) {
      this.relief = RELIEF;
      character.expression = 'RELIEVED';
      body.perform('wipeBrow');
    }
    if (state === 'FLEE') {
      this.nextPanic = profile.composure * (0.7 + 0.6 * random());
      this.nextLook = this.pause(profile.lookBacks) * (0.3 + 0.5 * random());
      this.styleLeft = 0;
      this.keepPlain();
    }
  }

  /** What the body does all the time: breathing, and leaning into turns. */
  private carry(dt: number, state: AiState | null, { body, mover }: NpcAiContext): void {
    const { manner } = this.character.body;
    const { profile } = this;
    this.effort = clamp(this.effort + (mover.speed > 3 ? TIRING : -RECOVERY) * dt, 0, 1);
    manner.breath = between(BREATH, this.effort);
    manner.breathRate = between(BREATH_RATE, this.effort);
    manner.sway = mover.speed ? 0 : SWAY;
    // Whoever crouches leans only to look out.
    if (state === 'HIDE') return;
    const turning = (body.yaw - body.pyaw) / dt;
    manner.lean = clamp(-turning * profile.turning.lean, -MOST_LEAN, MOST_LEAN);
  }

  /** Looks about and makes a gesture now and then. Whoever walks keeps the arms to the walk. */
  private idle(dt: number, context: NpcAiContext): void {
    const { character, profile, random } = this;
    const { body } = character;
    if (this.relief > 0) {
      this.relief -= dt;
      if (this.relief <= 0) character.expression = null;
      return;
    }
    if (this.lookLeft > 0) {
      this.lookLeft -= dt;
      if (this.lookLeft <= 0) this.turnHead(null);
    }
    this.nextLook -= dt;
    this.nextGesture -= dt;
    // One thing at a time.
    if (body.gesture || this.lookLeft > 0) return;
    if (this.nextGesture <= 0 && context.state === 'IDLE') {
      this.nextGesture = this.pause(profile.gestures);
      const any = random() < profile.whims;
      const name = pickWeighted(GESTURE_NAMES, (g) => (any ? 1 : (profile.idleGestures[g] ?? 0)), random);
      if (name) body.perform(name);
    } else if (this.nextLook <= 0) {
      this.nextLook = this.pause(profile.glances);
      this.lookLeft = between(GLANCE_TIME, random());
      const side = random() < 0.5 ? 1 : -1;
      this.turnHead(side * between(GLANCE, random()), (random() - 0.4) * 0.2, side * profile.headTilt);
    }
  }

  /** Looks at the player, until the clip of the start takes the head. */
  private stare(context: NpcAiContext): void {
    const { character } = this;
    if (context.wait > 0) {
      this.watch(context);
      return;
    }
    if (character.state === 'REACTION') {
      if (character.body.looking || character.body.gesture) {
        character.body.settle();
        character.lookX = 0;
      }
    } else this.watch(context);
  }

  /** Which clip shows the run: now and then a look back, and arms in the air while the player is near. */
  private run(dt: number, context: NpcAiContext): void {
    const { character, profile, random, style } = this;
    const { available } = character.animation;
    const player = context.player();
    if (context.gait !== 'FLEE' || !context.senses.attentive || !player) {
      if (style !== 'RUN' || this.styleLeft > 0) this.show('RUN', 0);
      if (context.gait !== 'FLEE') this.keepPlain();
      return;
    }
    const { faces, panicIntensity } = profile;
    this.nextLook -= dt;
    this.nextPanic -= dt;
    if (this.styleLeft > 0) {
      this.styleLeft -= dt;
      if (this.styleLeft > 0) return;
      this.show('RUN', 0);
      this.keepPlain();
      return;
    }
    character.expression = faces.run;
    const { body } = context;
    const side = this.sideOf(context);
    if (this.nextLook <= 0 && Math.abs(side) > BEHIND) {
      this.nextLook = this.pause(profile.lookBacks);
      const seconds = between(profile.lookBackTime, random());
      if (available.includes('LOOK_BACK')) this.show('LOOK_BACK', seconds);
      else {
        // Without the clip the head goes as far round as it can.
        this.show('RUN', seconds);
        this.turnHead(side);
      }
      character.expression = faces.lookBack;
      return;
    }
    const near = Math.hypot(player.x - body.x, player.z - body.z) < NEAR + NEAR_WILD * panicIntensity;
    if (this.nextPanic > 0 || !near || !panicIntensity || !available.includes('PANIC')) return;
    const seconds = between(WILD_TIME, panicIntensity) * (0.7 + 0.6 * random());
    this.nextPanic = seconds + between(TAME_TIME, panicIntensity) * (0.7 + 0.6 * random());
    this.show('PANIC', seconds);
    // The face of the clip.
    character.expression = null;
  }

  private makeAnEntrance({ hideout: { entrance } }: NpcAiContext): void {
    if (entrance === this.entrance) return;
    this.entrance = entrance;
    if (entrance) this.character.body.perform(entrance);
  }

  /** Crouches behind something, and looks out now and then: round the end of the cover, or over it. */
  private lurk(context: NpcAiContext): void {
    const { character, profile } = this;
    const { peek, place } = context.hideout;
    if (peek === this.peek) return;
    this.peek = peek;
    character.expression = peek === 'rise' ? profile.faces.lookBack : null;
    if (!peek) {
      this.turnHead(null);
      character.body.manner.lean = 0;
      return;
    }
    const side = place?.side ?? 1;
    const seen = context.player() ? clamp(this.sideOf(context), -1, 1) : 0;
    this.turnHead(peek === 'rise' ? seen : side * PEEK_TURN, PEEK_UP, 0);
    if (peek === 'glance' && place) character.body.manner.lean = -side * PEEK_LEAN;
  }

  /** Whatever comes next can wait for a moment. */
  private keepPlain(): void {
    this.nextLook = Math.max(this.nextLook, PLAIN);
    this.nextPanic = Math.max(this.nextPanic, PLAIN);
  }

  private show(style: NpcState, seconds: number): void {
    this.style = style;
    this.styleLeft = seconds;
    if (style !== 'LOOK_BACK') this.turnHead(null);
    // The clip looks over the left shoulder.
    else this.character.lookX = 1;
  }

  /** Turns the head to the player, or gives it back when there is nobody to look at. */
  private watch(context: NpcAiContext): void {
    if (context.player() && context.senses.attentive) this.turnHead(this.sideOf(context), 0, 0);
    else if (this.character.body.looking) this.turnHead(null);
  }

  /** How far round the player is, positive on the left. Who is right behind stays on the side where they were. */
  private sideOf({ player, body }: NpcAiContext): number {
    const { x, z } = player()!;
    const round = lerpAngle(body.yaw, Math.atan2(x - body.x, z - body.z), 1) - body.yaw;
    if (Math.abs(round) < ROUND) this.side = round < 0 ? -1 : 1;
    return Math.abs(round) * this.side;
  }

  private turnHead(yaw: number | null, pitch = 0, tilt = 0): void {
    const { character } = this;
    character.body.look(yaw, pitch, tilt);
    character.lookX = yaw === null ? 0 : clamp(yaw, -1, 1);
  }

  /** Seconds between two of something that happens so many times a minute. */
  private pause(perMinute: number): number {
    return perMinute ? (60 / perMinute) * (0.6 + 0.8 * this.random()) : Infinity;
  }
}
