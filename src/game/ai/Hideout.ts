import { GESTURES, type Gesture, type GestureName } from '../characters/npc/gestures';
import type { HidingConfig } from '../config/hiding';
import type { MovementConfig } from '../config/npcMovement';
import type { HidingManner, Range } from '../config/npcPersonality';
import type { Point } from '../core/math';
import type { Rng } from '../core/random';
import type { CoverRegistry, HidingPlace } from '../world/cover/CoverRegistry';
import { shieldOf } from '../world/cover/shield';
import type { Escape } from './Escape';
import type { HidingPlanner, RankedPlace } from './HidingPlanner';
import type { NpcBody, NpcMover } from './NpcMover';
import type { NpcSenses, PlayerPlace, Posture } from './NpcSenses';

export type HideoutStatus =
  /** Not hiding. */
  | 'none'
  /** On the way to the free square beside the place. */
  | 'going'
  /** The last step, the turn, and whatever they do before they crouch. */
  | 'arriving'
  | 'hidden';

/** found: the player sees them, or stands right there. lost: the place is no good any more. over: long enough. */
export type HideoutNews = 'found' | 'lost' | 'over' | null;

/** glance: only the head goes round the end of the cover. rise: they get up for it, and can be seen above it. */
export type Peek = 'glance' | 'rise' | null;

/** Where the eyes and the knees of somebody who crouches are, as a share of their height; and of somebody who stands. */
const CROUCHED = [0.53, 0.22] as const;
const UPRIGHT = [0.79, 0.45] as const;
/** Between two looks whether the place is still good, on the way there. */
const CHECK = 0.3;
/** Nobody is on the way for longer than this, or stuck more often on the way to one place. */
const LONGEST_WAY = 12;
const MOST_BLOCKED = 3;
/** The last step: held up by somebody for this long, this near is near enough. */
const HELD_UP = 0.6;
const NEARLY = 0.6;
/** Seconds that it takes to turn round. */
const TURN = 0.8;
/** How fast they get over having been seen for a moment, compared with how fast it frightens them. */
const RELAX = 0.5;
/** Nobody gets up to look while the player is nearer than this. */
const TOO_BOLD = 6;

const between = ([a, b]: Range, k: number) => a + (b - a) * k;
const distance = (a: Readonly<Point>, b: Readonly<Point>) => Math.hypot(a.x - b.x, a.z - b.z);
const isPlace = (spot: Readonly<Point>): spot is HidingPlace => 'cover' in spot;

export interface HideoutParts {
  id: string;
  body: NpcBody;
  /** Units from the feet to the top of the head. */
  height: number;
  mover: NpcMover;
  escape: Escape;
  senses: NpcSenses;
  planner: HidingPlanner;
  covers: CoverRegistry;
  config: Readonly<HidingConfig>;
  manner: Readonly<HidingManner>;
  movement: Readonly<MovementConfig>;
  player: () => Readonly<PlayerPlace> | null;
  random: Rng;
  neighbours: (within: number, into: Readonly<Point>[]) => void;
}

/**
 * How one person hides: looks for a place when they are frightened, reserves it, gets there with their Escape and their
 * mover, stays, looks out, and notices when they are found. It moves no body itself and changes no state; the states
 * PANIC and FLEE ask it for a place, and HIDE begins it, updates it and ends it. Whatever becomes of it, the place is
 * free again after end().
 */
export class Hideout {
  status: HideoutStatus = 'none';
  /** What they reserved, or null when they crouch in the open. */
  place: HidingPlace | null = null;
  peek: Peek = null;
  /** What they do before they crouch, while they do it. */
  entrance: GestureName | null = null;
  /** Seconds they have been seen, about. */
  exposed = 0;
  /** What came of the last search, the best first. For the debug view. */
  considered: readonly RankedPlace[] = [];

  /** Until they may look for a place again. */
  private wait = 0;
  private chosen: HidingPlace | null = null;
  /** How it ended. It stays until end(): a change of state may have to wait for a moment. */
  private outcome: HideoutNews = null;
  /** Where they are going: the free square, then the place itself. */
  private spot: Readonly<Point> | null = null;
  private left = 0;
  private check = 0;
  private changes = 0;
  private blocked = 0;
  private held = 0;
  private turning = 0;
  private nextPeek = 0;
  private peekLeft = 0;
  private readonly others: Readonly<Point>[] = [];
  private readonly crouched: Posture;
  private readonly upright: Posture;

  constructor(private readonly parts: HideoutParts) {
    const at = (shares: readonly number[]) => shares.map((share) => share * parts.height);
    this.crouched = { heights: at(CROUCHED), allRound: true };
    this.upright = { heights: at(UPRIGHT), allRound: true };
  }

  /** For the senses: how they hold themselves, or null while they run and stand like everybody else. */
  get posture(): Posture | null {
    if (this.status !== 'hidden') return null;
    return this.peek === 'rise' ? this.upright : this.crouched;
  }

  /** Whether they are still on their way, so that all looks like running away. */
  get onTheWay(): boolean {
    return this.status === 'going' || this.status === 'arriving';
  }

  /** Whether the player is far enough away to come out and stay. */
  get coastClear(): boolean {
    const threat = this.parts.player();
    return !threat || distance(threat, this.parts.body) > this.parts.config.coast;
  }

  /** Call it when they take fright: it takes them a moment to think of hiding. */
  alarm(): void {
    const { manner, random } = this.parts;
    this.chosen = null;
    this.wait = Math.max(this.wait, between(manner.after, random()));
  }

  /** Lets time go by. NpcBrain calls it in every step, whatever the state. */
  pass(dt: number): void {
    this.wait -= dt;
  }

  /**
   * Looks for a place, but not in every step. True: there is one that is better than running on, and they want to go to
   * HIDE. It is not reserved before begin().
   */
  seek(): boolean {
    const { config, senses } = this.parts;
    if (this.chosen) return true;
    if (!config.enabled || this.wait > 0 || !senses.attentive) return false;
    this.wait = config.every * (0.8 + 0.4 * this.parts.random());
    this.chosen = this.choose(null);
    return this.chosen !== null;
  }

  /**
   * Sets off to a place: to the one they were told, or the one they found. With neither they crouch where they are.
   * A place of the registry is reserved; any other point is just gone to.
   */
  begin(told: Readonly<Point> | null = null): void {
    const { covers, id, config, mover } = this.parts;
    const spot = told ?? this.chosen;
    this.chosen = null;
    this.changes = config.changes;
    this.exposed = 0;
    if (!spot) {
      mover.halt();
      this.crouch();
    } else if (!isPlace(spot)) this.go(spot, spot);
    // Somebody was faster. The first update() tells.
    else if (covers.reserve(spot, id)) this.goTo(spot);
  }

  /** Gives the place up. Twice does no harm. */
  end(): void {
    const { covers, id, escape, mover, config, random } = this.parts;
    if (this.status !== 'none') this.wait = config.again * (0.8 + 0.4 * random());
    covers.release(id);
    this.status = 'none';
    this.place = this.spot = this.chosen = null;
    this.outcome = null;
    this.peek = this.entrance = null;
    escape.end();
    mover.stop();
  }

  update(dt: number): HideoutNews {
    this.outcome ??= this.goOn(dt);
    return this.outcome;
  }

  // ---- Private

  private goOn(dt: number): HideoutNews {
    if (this.place && this.parts.covers.userOf(this.place) !== this.parts.id) return this.change();
    if (this.status === 'going') return this.approach(dt);
    if (this.status === 'arriving') return this.arrive(dt);
    return this.status === 'hidden' ? this.stay(dt) : 'lost';
  }

  private choose(except: HidingPlace | null): HidingPlace | null {
    const { planner, body, player, manner, movement, random, neighbours } = this.parts;
    const threat = player();
    if (!threat) return null;
    neighbours(manner.reach, this.others);
    const { best, ranking } = planner.choose({
      ...{ from: body, threat, others: this.others, except, manner, movement, random },
      heights: this.crouched.heights,
    });
    this.considered = ranking;
    return best?.place ?? null;
  }

  private goTo(place: HidingPlace): void {
    this.place = place;
    this.go(place.door, place);
  }

  private go(door: Readonly<Point>, spot: Readonly<Point>): void {
    const { escape } = this.parts;
    this.status = 'going';
    this.spot = spot;
    this.left = LONGEST_WAY;
    this.check = CHECK;
    this.blocked = escape.blocked;
    escape.begin({ target: door, wary: true });
  }

  /** The place is no good any more: to another one, or it is over. */
  private change(): HideoutNews {
    const { covers, id, senses } = this.parts;
    const before = this.place;
    covers.release(id);
    this.place = null;
    this.entrance = null;
    if (!before || this.status === 'hidden' || !senses.attentive || this.changes <= 0) return 'lost';
    this.changes--;
    const other = this.choose(before);
    if (!other || !covers.reserve(other, id)) return 'lost';
    this.goTo(other);
    return null;
  }

  private approach(dt: number): HideoutNews {
    const { escape, mover, movement } = this.parts;
    escape.update(dt);
    this.left -= dt;
    if (this.left <= 0) return 'lost';
    if (escape.status === 'there') {
      escape.end();
      this.status = 'arriving';
      this.held = this.turning = 0;
      mover.goTo(this.spot!, movement.topSpeed);
      return null;
    }
    // No way there, or none that does not lead past the player.
    if (escape.status === 'cornered' || escape.status === 'waiting') return this.change();
    if (escape.blocked - this.blocked > MOST_BLOCKED) return this.change();
    return this.reconsider(dt);
  }

  /** Now and then on the way: is it still behind the cover from where the player is by now? */
  private reconsider(dt: number): HideoutNews {
    const { player, body, config, senses } = this.parts;
    const { place } = this;
    this.check -= dt;
    if (this.check > 0) return null;
    this.check = CHECK;
    const threat = player();
    if (!threat || !senses.attentive) return null;
    if (distance(threat, body) < config.tooClose) return 'lost';
    if (!place) return null;
    const spoilt = distance(threat, place) < config.tooClose;
    return spoilt || shieldOf(place.cover.outline, place, threat) < config.shield ? this.change() : null;
  }

  private arrive(dt: number): HideoutNews {
    const { mover, body, manner, senses } = this.parts;
    const { place, spot } = this;
    if (this.turning > 0) {
      this.turning -= dt;
      // No time for that now.
      if (senses.now.visible && this.turning > 0) this.turning = Math.min(this.turning, dt);
      if (this.turning <= 0) this.crouch();
      return null;
    }
    this.held = mover.progress === 'stuck' ? this.held + dt : 0;
    const held = this.held > HELD_UP;
    if (mover.progress === 'there' || (held && distance(body, spot!) < NEARLY)) {
      mover.halt();
      if (place) mover.run(place.yaw, 0);
      if (place && manner.entrance && !senses.now.visible) {
        this.entrance = manner.entrance;
        this.turning = (GESTURES[manner.entrance] as Gesture).seconds;
      } else this.crouch();
      return null;
    }
    return held ? this.change() : this.reconsider(dt);
  }

  private crouch(): void {
    const { manner, random } = this.parts;
    this.status = 'hidden';
    this.entrance = null;
    this.left = between(manner.patience, random());
    this.turning = TURN;
    this.exposed = 0;
    this.planPeek();
  }

  private stay(dt: number): HideoutNews {
    const { senses, player, body, manner, config, mover } = this.parts;
    if (this.turning > 0) {
      this.turning -= dt;
      if (this.turning <= 0) mover.halt();
    }
    // As in every other state: whoever was told not to mind the player waits to be told what comes next.
    if (!senses.attentive) return null;
    this.lookOut(dt);
    const threat = player();
    if (threat && distance(threat, body) < config.foundWithin) return 'found';
    const { visible, close } = senses.now;
    this.exposed = Math.max(0, this.exposed + (visible ? (close ? 2 : 1) : -RELAX) * dt);
    if (visible && this.exposed >= manner.nerve) return 'found';
    this.left -= dt;
    return this.left <= 0 ? 'over' : null;
  }

  private planPeek(): void {
    const { manner, random } = this.parts;
    this.peek = null;
    this.nextPeek = manner.peeks ? (60 / manner.peeks) * (0.6 + 0.8 * random()) : Infinity;
  }

  private lookOut(dt: number): void {
    const { manner, random, senses } = this.parts;
    if (this.peek) {
      this.peekLeft -= dt;
      // Down again at once when somebody looks.
      if (this.peekLeft <= 0 || (this.peek === 'rise' && senses.now.visible && this.exposed > 0.3)) this.planPeek();
      return;
    }
    this.nextPeek -= dt;
    if (this.nextPeek > 0) return;
    const [bold, long] = [random(), random()];
    const threat = this.parts.player();
    const dares = !threat || distance(threat, this.parts.body) > TOO_BOLD;
    this.peek = dares && bold < manner.rises ? 'rise' : 'glance';
    this.peekLeft = between(manner.peekTime, long);
  }
}
