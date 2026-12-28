import type { ClipName } from '../characters/clips';
import { CLIPS } from '../characters/clips';
import type { Person } from '../characters/Person';
import { tune } from '../config/tuning';
import { clamp } from '../core/math';
import { airTime, type PlayerBody } from './movement';
import type { AttackKind } from './PlayerAttack';

export type PlayerPose = 'idle' | 'walk' | 'run' | 'sprint' | 'jump';

/** Slower than this is standing. */
const STANDING = 1;
/** Seconds to blend from one pose to the next. */
const BLEND = 0.12;
/** The speed each clip was drawn for, in units a second. */
const DRAWN_FOR = { walk: 3.2, run: 8.4, sprint: 10.6 } as const;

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
    person.overlay(ATTACK_CLIPS[kind], seconds);
  }

  /** Lifts the broom like a bat, for as long as the charge takes. */
  charge(person: Person, seconds: number): void {
    person.overlay('backlift', seconds, 'hold');
  }

  /** Trembles at full power until the shot. */
  charged(person: Person): void {
    person.overlay('ready', CLIPS.ready.duration, 'repeat');
  }

  /** Lowers the broom again without a shot. */
  callOff(person: Person): void {
    person.endOverlay(['backlift', 'ready']);
  }

  step(person: Person, body: PlayerBody, wanted: number): void {
    const pose = choosePose(this.pose, body, wanted);
    const changed = pose !== this.pose;
    this.pose = pose;
    if (pose === 'jump') {
      // Once per jump, stretched over the time in the air.
      if (!changed) return;
      person.play('jump', BLEND * 0.5, true);
      person.action('jump').timeScale = CLIPS.jump.duration / airTime();
      return;
    }
    const clip: ClipName = pose;
    person.play(clip, BLEND);
    if (pose !== 'idle') person.action(clip).timeScale = clamp(body.speed / DRAWN_FOR[pose], 0.5, 1.4);
  }
}
