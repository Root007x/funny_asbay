import { tune } from '../config/tuning';
import {
  clearDistance,
  gatherAround,
  keepOutside,
  type Lens,
  type ViewBlockers,
  type ViewBox,
} from '../world/viewBlockers';
import { clamp, lerp } from './math';
import type { Stage } from './Stage';

/** What the camera follows. It knows nothing else about the player. */
export interface Followed {
  x: number;
  y: number;
  z: number;
}

const RADIANS = Math.PI / 180;
/** The near edge of the picture; close enough that a wall at cam_clearance is never cut open. */
const NEAR = 0.2;
/** Where a rising camera ends up: this tilt, looking this much higher and further ahead: over a bus, roof or tree. */
const RISEN_TILT = 76 * RADIANS;
const RISEN_LOOK = 2.6;
const RISEN_AHEAD = 1.2;
/** How the rise is tried out, from none to all of it. */
const RISES = [0, 0.25, 0.5, 0.75, 1] as const;
/** Seconds that it must have room lower down before it sinks again, so it does not bob along a row of things. */
const SINK_AFTER = 0.35;
/** How fast the lens goes to a new best place: when it must, and when it only sinks back down. */
const HURRY = 15;
const CALM = 7;
/** How fast it climbs a wall that keeps it from there, in units a second. */
const CLIMB = 14;
/** And how far above that place at most. Enough for a bus or a tree next to it. */
const CLIMB_OVER = 3;
/** Seconds the player may stay hidden before the camera gives up gliding and cuts to the best place. */
const PATIENCE = 0.6;
/** The chest: always outside the walls, so every look for room starts there. */
const CHEST = 1;
const HEAD = 1.5;
/** Units of a shake at full force. */
const SHAKE = 0.4;

/** Where the camera could stand: the point it looks at, and from which side. */
interface View {
  x: number;
  y: number;
  z: number;
  heading: number;
  tilt: number;
}

/**
 * The third-person camera. It works out the best free place behind the player, and its lens glides there without
 * ever entering anything. It moves in steps like everything else and is drawn between the last two. The player runs
 * relative to `heading`; the rig reads only where the player is.
 */
export class CameraRig {
  /** Where the camera has followed the player to. */
  x = 0;
  y = 0;
  z = 0;
  /** The yaw the camera looks along, in Three.js terms: 0 looks along -z. */
  heading = 0;

  private tilt = 0;
  /** Where the player wants it. */
  private wantHeading = 0;
  private wantTilt = 0;
  /** How far it should rise for want of room, 0 to 1. */
  private rise = 0;
  /** Seconds that less would have done. */
  private spare = 0;
  /** How fast the lens glides now: HURRY or CALM. */
  private pace = HURRY;
  /** How far back the best place is. */
  private back = 1;
  /** Seconds that something has stood between the lens and the player. */
  private hidden = 0;

  /** What can hide the player now. Filled anew every step. */
  private readonly around: { boxes: ViewBox[]; solids: ViewBlockers['solids'] } = { boxes: [], solids: [] };
  /** What hangs over their head: balconies, roofs, trees. */
  private readonly overhead = { boxes: [] as ViewBox[], solids: [] };
  private readonly view: View = { x: 0, y: 0, z: 0, heading: 0, tilt: 0 };
  /** The lens and what it looks at, now and a step ago. */
  private readonly lens: Lens = { x: 0, y: 0, z: 0 };
  private readonly look: Lens = { x: 0, y: 0, z: 0 };
  /** How fast they glide, apart from following and turning. */
  private readonly lensSpeed: Lens = { x: 0, y: 0, z: 0 };
  private readonly lookSpeed: Lens = { x: 0, y: 0, z: 0 };
  private readonly lensBefore: Lens = { x: 0, y: 0, z: 0 };
  private readonly lookBefore: Lens = { x: 0, y: 0, z: 0 };

  /** Units from the lens to what it looks at. */
  get distance(): number {
    const { lens, look } = this;
    return Math.hypot(lens.x - look.x, lens.y - look.y, lens.z - look.z);
  }

  /** Turns at once, without easing. tilt: degrees above the horizon; left out, it is the resting one. */
  face(heading: number, tilt = restingTilt() / RADIANS): void {
    this.heading = this.wantHeading = heading;
    this.tilt = this.wantTilt = clampTilt(tilt * RADIANS);
    this.setView(this.rise);
    this.settle();
  }

  /** Puts the camera behind a player who looks along -z, without easing. */
  snapTo(target: Followed, wide: number): void {
    this.x = target.x;
    this.y = target.y;
    this.z = target.z;
    this.rise = this.spare = 0;
    this.back = tune.cam_distance * wide;
    this.face(0);
  }

  /** Looks around, in degrees. Call it every step, also while the game holds still, so no movement is lost. */
  turn(by: Readonly<{ turn: number; tilt: number }>): void {
    this.wantHeading -= by.turn * RADIANS;
    this.wantTilt = clampTilt(this.wantTilt + by.tilt * RADIANS);
  }

  /** wide: how much further back a tall screen needs the camera. */
  step(target: Followed, blockers: ViewBlockers, wide: number, dt: number): void {
    const { view, lens, look } = this;
    Object.assign(this.lensBefore, lens);
    Object.assign(this.lookBefore, look);

    const turned = (this.wantHeading - this.heading) * ease(tune.cam_turn_ease, dt);
    this.heading += turned;
    this.tilt += (this.wantTilt - this.tilt) * ease(tune.cam_turn_ease, dt);
    const { x, y, z } = this;
    const followed = ease(tune.cam_follow, dt);
    this.x += (target.x - x) * followed;
    this.y += (target.y - y) * followed;
    this.z += (target.z - z) * followed;

    const far = tune.cam_distance * wide;
    const { around } = this;
    gatherAround(
      blockers.boxes,
      around.boxes,
      target.x,
      target.z,
      far + 2,
      tune.cam_clearance + 0.05,
      this.overhead.boxes,
    );
    around.solids = blockers.solids;
    const rise = this.findRise(target, far);
    this.spare = rise < this.rise ? this.spare + dt : 0;
    const cramped = rise !== this.rise && this.roomFor(target, this.rise, far) < Math.min(tune.cam_room, far);
    if (rise > this.rise || cramped || this.spare > SINK_AFTER) {
      this.pace = rise > this.rise || cramped ? HURRY : CALM;
      this.rise = rise;
    }
    const room = this.roomFor(target, this.rise, far);
    this.back = Math.min(room, this.back + (far - this.back) * ease(tune.cam_return, dt));

    // First move and turn along with the player, so that following and turning add no delay of their own...
    const cos = Math.cos(turned);
    const sin = Math.sin(turned);
    const lensX = lens.x - x;
    const lensZ = lens.z - z;
    const lookX = look.x - x;
    const lookZ = look.z - z;
    lens.x = this.x + lensX * cos + lensZ * sin;
    lens.y += this.y - y;
    lens.z = this.z + lensZ * cos - lensX * sin;
    look.x = this.x + lookX * cos + lookZ * sin;
    look.y += this.y - y;
    look.z = this.z + lookZ * cos - lookX * sin;
    // ...then glide to the best place.
    const { lensSpeed, lookSpeed } = this;
    const { x: fromX, y: fromY, z: fromZ } = lens;
    const flat = Math.cos(view.tilt) * this.back;
    glide(look, lookSpeed, view.x, view.y, view.z, this.pace, dt);
    glide(
      lens,
      lensSpeed,
      view.x + Math.sin(view.heading) * flat,
      view.y + Math.sin(view.tilt) * this.back,
      view.z + Math.cos(view.heading) * flat,
      this.pace,
      dt,
    );
    const margin = tune.cam_clearance * 0.95;
    if (keepOutside(blockers, this.lensBefore, lens, margin)) {
      // A wall in the way: climb it, and carry on from there. Not up a house, though: it only slides along that.
      if (lens.y < view.y + Math.sin(view.tilt) * this.back + CLIMB_OVER) lens.y += CLIMB * dt;
      keepOutside(blockers, this.lensBefore, lens, margin);
      lensSpeed.x = (lens.x - fromX) / dt;
      lensSpeed.y = (lens.y - fromY) / dt;
      lensSpeed.z = (lens.z - fromZ) / dt;
    }
    this.hidden = this.seesPlayer() ? 0 : this.hidden + dt;
    if (this.hidden > 0) this.pace = HURRY;
    if (this.hidden > PATIENCE) this.settle();
  }

  /** alpha: how far the frame lies between two steps. shake: 0 for none. */
  draw(stage: Stage, alpha: number, time: number, shake: number): void {
    const { lens, look, lensBefore, lookBefore, heading } = this;
    const { camera, sun } = stage;
    stage.setLens(tune.cam_fov, NEAR);
    // The camera and what it looks at shake together, so the horizon stays level and still.
    const sway = Math.sin(time * 91) * shake * SHAKE;
    const bob = Math.cos(time * 77) * shake * SHAKE;
    const swayX = Math.cos(heading) * sway;
    const swayZ = -Math.sin(heading) * sway;
    camera.position.set(
      lerp(lensBefore.x, lens.x, alpha) + swayX,
      lerp(lensBefore.y, lens.y, alpha) + bob,
      lerp(lensBefore.z, lens.z, alpha) + swayZ,
    );
    const x = lerp(lookBefore.x, look.x, alpha);
    const z = lerp(lookBefore.z, look.z, alpha);
    camera.lookAt(x + swayX, lerp(lookBefore.y, look.y, alpha) + bob, z + swayZ);
    // The shadows are drawn round a point a little ahead.
    sun.target.position.set(x - Math.sin(heading) * 5, 0, z - Math.cos(heading) * 5);
  }

  /** Puts the lens where the view wants it, at once. */
  private settle(): void {
    const { view, lens, look } = this;
    const flat = Math.cos(view.tilt) * this.back;
    look.x = view.x;
    look.y = view.y;
    look.z = view.z;
    lens.x = view.x + Math.sin(view.heading) * flat;
    lens.y = view.y + Math.sin(view.tilt) * this.back;
    lens.z = view.z + Math.cos(view.heading) * flat;
    this.hidden = 0;
    this.lensSpeed.x = this.lensSpeed.y = this.lensSpeed.z = 0;
    this.lookSpeed.x = this.lookSpeed.y = this.lookSpeed.z = 0;
    Object.assign(this.lensBefore, lens);
    Object.assign(this.lookBefore, look);
  }

  private seesPlayer(): boolean {
    const { lens, look, around, distance } = this;
    const dx = (lens.x - look.x) / distance;
    const dy = (lens.y - look.y) / distance;
    const dz = (lens.z - look.z) / distance;
    return clearDistance(around, look.x, look.y, look.z, dx, dy, dz, distance, 0) >= distance;
  }

  /** The smallest rise with enough room behind the player and their head in sight; failing that, with enough room. */
  private findRise(target: Followed, far: number): number {
    const enough = Math.min(tune.cam_room, far);
    let roomy = -1;
    let best = 0;
    let most = -1;
    for (const rise of RISES) {
      const room = this.roomFor(target, rise, far);
      if (room >= enough) {
        if (this.headInSight(target, room)) return rise;
        if (roomy < 0) roomy = rise;
      }
      if (room > most + 0.1) {
        most = room;
        best = rise;
      }
    }
    return roomy < 0 ? best : roomy;
  }

  /** Whether the head could be seen from that far back in the view. */
  private headInSight(target: Followed, back: number): boolean {
    const { view, around } = this;
    const head = target.y + HEAD;
    const flat = Math.cos(view.tilt) * back;
    const dx = view.x + Math.sin(view.heading) * flat - target.x;
    const dy = view.y + Math.sin(view.tilt) * back - head;
    const dz = view.z + Math.cos(view.heading) * flat - target.z;
    const length = Math.hypot(dx, dy, dz);
    const clear = clearDistance(around, target.x, head, target.z, dx / length, dy / length, dz / length, length, 0);
    return clear >= length;
  }

  /** Points the view at the player, risen that much. */
  private setView(rise: number): void {
    const { view } = this;
    view.x = this.x;
    view.y = this.y + tune.cam_look_height + rise * RISEN_LOOK;
    view.z = this.z;
    view.heading = this.heading;
    view.tilt = lerp(this.tilt, Math.max(this.tilt, RISEN_TILT), rise);
  }

  /** How far back the camera can go at this rise. Points the view there, out of any walls. */
  private roomFor(target: Followed, rise: number, far: number): number {
    const { view, around } = this;
    const margin = tune.cam_clearance;
    this.setView(rise);
    const { y } = view;
    // A step ahead leads out from under the edge of a roof; between two roofs only straight up does.
    this.place(target, rise * RISEN_AHEAD);
    if (view.y < y) {
      view.y = y;
      this.place(target, 0);
    }
    const flat = Math.cos(view.tilt);
    const backX = Math.sin(view.heading) * flat;
    const backZ = Math.cos(view.heading) * flat;
    const up = Math.sin(view.tilt);
    const room = clearDistance(around, view.x, view.y, view.z, backX, up, backZ, far, margin);
    // Out from under a balcony is fine; up into it, or into the floors above, is not.
    for (const b of this.overhead.boxes) {
      if (!within(b, view.x + backX * room, view.y + up * room, view.z + backZ * room, margin)) continue;
      const under = clearDistance(this.overhead, view.x, view.y, view.z, backX, up, backZ, room, margin);
      return under < room ? under : 0;
    }
    return room;
  }

  /** Moves the point looked at that far ahead of the player, along the ground first and then up, until a wall. */
  private place(target: Followed, ahead: number): void {
    const { view, around } = this;
    const chest = target.y + CHEST;
    // A hair further from things than the way back needs, or that would start on their edge and pass through.
    const apart = tune.cam_clearance + 0.02;
    const dx = this.x - Math.sin(this.heading) * ahead - target.x;
    const dz = this.z - Math.cos(this.heading) * ahead - target.z;
    const length = Math.hypot(dx, dz);
    let share = 0;
    if (length > 1e-6) {
      const ux = dx / length;
      const uz = dz / length;
      share = clearDistance(around, target.x, chest, target.z, ux, 0, uz, length, apart) / length;
    }
    view.x = target.x + dx * share;
    view.z = target.z + dz * share;
    if (view.y > chest) {
      view.y = chest + clearDistance(around, view.x, chest, view.z, 0, 1, 0, view.y - chest, apart);
    }
  }
}

const within = (b: ViewBox, x: number, y: number, z: number, margin: number): boolean =>
  x > b.x0 - margin &&
  x < b.x1 + margin &&
  y > b.y0 - margin &&
  y < b.y1 + margin &&
  z > b.z0 - margin &&
  z < b.z1 + margin;

/** The share of the way to go in one step, the same on any step length. */
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** One step of a spring without bounce: it starts gently, stops gently and never overshoots. */
function glide(point: Lens, speed: Lens, x: number, y: number, z: number, pace: number, dt: number): void {
  const left = Math.exp(-pace * dt);
  const offX = point.x - x;
  const offY = point.y - y;
  const offZ = point.z - z;
  const pullX = (speed.x + pace * offX) * dt;
  const pullY = (speed.y + pace * offY) * dt;
  const pullZ = (speed.z + pace * offZ) * dt;
  speed.x = (speed.x - pace * pullX) * left;
  speed.y = (speed.y - pace * pullY) * left;
  speed.z = (speed.z - pace * pullZ) * left;
  point.x = x + (offX + pullX) * left;
  point.y = y + (offY + pullY) * left;
  point.z = z + (offZ + pullZ) * left;
}

const clampTilt = (tilt: number): number => clamp(tilt, tune.cam_tilt_min * RADIANS, tune.cam_tilt_max * RADIANS);

/** The tilt that puts the camera at its tuned height. */
const restingTilt = (): number => Math.asin(clamp((tune.cam_height - tune.cam_look_height) / tune.cam_distance, -1, 1));
