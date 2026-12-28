import type { ClipName } from '../characters/clips';
import type { Person } from '../characters/Person';
import { tune } from '../config/tuning';
import { clamp } from '../core/math';
import { airTime, type PlayerBody } from './movement';
import type { AttackKind } from './PlayerAttack';

export type PlayerPose = 'idle' | 'walk' | 'run' | 'sprint' | 'jump';

/** Slower than this is standing. */
const STANDING = 1;
/** Seconds to blend into each pose, and into the clips laid over them. */
const BLEND = {
  ...{ idle: 0.16, walk: 0.14, run: 0.12, sprint: 0.14, jump: 0.06 },
  ...{ attack: 0.05, charge: 0.18, land: 0.05 },
} as const;
/** Seconds the knees give way after a jump. */
const LAND_TIME = 0.24;
/** How much slower or faster than drawn a gait may play, so that the feet keep up with the ground. */
const PACE = { min: 0.4, max: 1.6 } as const;
/** The speed each clip was drawn for, in units a second. At that speed the feet do not slide. */
export const DRAWN_FOR = { walk: 3.2, run: 8.4, sprint: 10.6 } as const;

/**
 * Picks the pose from what the body really does; a push against a wall is standing.
 * wanted: the speed asked for, 0 to stop. It only decides between the gaits, so a start from rest goes straight
 * to the right one, and slowing down does not run through all of them.
 */
export function choosePose(now: PlayerPose, body: Pick<PlayerBody, 'grounded' | 'speed'>, wanted: number): PlayerPose {
  if (!body.grounded) return 'jump';
  if (body.speed <= STANDING) return 'idle';
  const moving = now === 'walk' || now === 'run' || now === 'sprint';
  if (wanted <= STANDING && moving) return now;
  if (wanted > tune.walk_speed && body.speed > tune.walk_speed) return 'sprint';
  return Math.max(wanted, body.speed) < tune.walk_speed * 0.55 ? 'walk' : 'run';
}

/** The clip of each attack, stretched to the attack's own length: a spin, and a cricket shot for six. */
const ATTACK_CLIPS: Readonly<Record<AttackKind, ClipName>> = { LIGHT_ATTACK: 'swing', HEAVY_ATTACK: 'six' };

/** Plays the player's own movement. Attacks and cheers are laid over it, so it simply shows again after them. */
export class PlayerAnimation {
  private pose: PlayerPose = 'idle';

  reset(): void {
    this.pose = 'idle';
  }

  attack(person: Person, kind: AttackKind, seconds: number): void {
    person.overlay(ATTACK_CLIPS[kind], seconds, { fade: BLEND.attack });
  }

  /** Lifts the broom like a bat, for as long as the charge takes. */
  charge(person: Person, seconds: number): void {
    person.overlay('backlift', seconds, { after: 'hold', fade: BLEND.charge });
  }

  /** Trembles at full power until the shot. */
  charged(person: Person): void {
    person.overlay('ready', person.duration('ready'), { after: 'repeat', fade: BLEND.attack });
  }

  /** Lowers the broom again without a shot. */
  callOff(person: Person): void {
    person.endOverlay(['backlift', 'ready']);
  }

  /** The knees give way for a moment, unless an attack is going on. */
  land(person: Person): void {
    if (!person.overlaid) person.overlay('land', LAND_TIME, { fade: BLEND.land });
  }

  step(person: Person, body: PlayerBody, wanted: number): void {
    const pose = choosePose(this.pose, body, wanted);
    const changed = pose !== this.pose;
    this.pose = pose;
    // Someone who runs while they bat goes on running.
    person.legs = pose === 'idle';
    if (pose === 'jump') {
      // Once per jump, stretched over the time in the air.
      if (!changed) return;
      person.play('jump', BLEND.jump, true);
      person.action('jump').timeScale = person.duration('jump') / airTime();
      return;
    }
    const clip: ClipName = pose;
    person.play(clip, BLEND[pose]);
    if (pose !== 'idle') person.action(clip).timeScale = clamp(body.speed / DRAWN_FOR[pose], PACE.min, PACE.max);
  }
}
