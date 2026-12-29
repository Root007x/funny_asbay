import type { AiState } from '../config/npcAi';
import { FULL, sensesConfig, type AwarenessLevel, type SensesConfig } from '../config/npcSenses';
import { clamp, lerp, type Point } from '../core/math';
import { PLAYER_HEIGHT } from '../player/movement';
import type { Eye, LineOfSight } from './LineOfSight';

/** The player as far as others can notice them: where the feet are, and which way they face. */
export interface PlayerPlace extends Point {
  y: number;
  yaw: number;
}

export type SenseEventType =
  /** The player came into range and angle, or left them. A wall may still be in between. */
  | 'PLAYER_ENTERED_VISION'
  | 'PLAYER_LEFT_VISION'
  /** The player came into sight, with nothing in between, or went out of it. */
  | 'PLAYER_VISIBLE'
  | 'PLAYER_LOST'
  /** The player, in sight, came within closeRange. */
  | 'PLAYER_CLOSE'
  /** Awareness rose past another multiple of noteEvery. */
  | 'AWARENESS_INCREASED'
  /** Up or down. */
  | 'AWARENESS_LEVEL_CHANGED';

export interface SenseEvent {
  type: SenseEventType;
  id: string;
  /** Where the player was at the last look. If there is none any more, where they were last. */
  player: Readonly<Eye>;
  distance: number;
  awareness: number;
  level: AwarenessLevel;
  /** Seconds since the street was opened. */
  at: number;
}

/** How somebody holds themselves who does not simply stand. */
export interface Posture {
  /** From where on their body there may be a line to the player: one that is free is enough. The first are the eyes. */
  readonly heights: readonly number[];
  /** Whether they mind every side alike. */
  readonly allRound: boolean;
}

export interface SensesParts {
  id: string;
  body: Readonly<Point & { y: number; yaw: number }>;
  /** How high the eyes are above the feet. */
  eyes: number;
  /** null: they stand upright and look ahead. */
  posture?: () => Posture | null;
  config: Readonly<SensesConfig>;
  sight: LineOfSight;
  /** null while there is no player. */
  player: () => Readonly<PlayerPlace> | null;
  state: () => AiState | null;
  clock: () => number;
  /** 0 to 1: how much of the first interval goes by before the first look. */
  stagger: number;
  tell: (event: SenseEvent) => void;
}

/** What others look for is the chest: a low wall does not hide it. */
export const PLAYER_CHEST = PLAYER_HEIGHT * 0.62;
/** Faster than a sprinting player and a walker come together. Units a second. */
const CLOSING_SPEED = 14;
/** Who is close stays close up to this much farther away. */
const STILL_CLOSE = 1.15;
/** Looking exactly backwards must still be within 360 degrees. */
const ROUNDING = 1e-9;

/**
 * The senses of one street character. They look for the player now and then, and in between grow more or less sure
 * that the player is there. They move nobody and choose no state; see NpcAiConfig.notices for that.
 */
export class NpcSenses {
  /** The last look. */
  readonly now = {
    /** In range and angle, or very close. */
    inVision: false,
    /** And nothing in between. */
    visible: false,
    close: false,
    /** Whether that look needed a ray. */
    ray: false,
    distance: Infinity,
  };
  /** The two ends of the last ray. */
  readonly eye: Eye = { x: 0, y: 0, z: 0 };
  readonly chest: Eye = { x: 0, y: 0, z: 0 };
  /** While false they do not look, forget what they saw, and never change state because of it. */
  attentive = true;

  private settings: Readonly<SensesConfig>;
  /** Of half the angle. */
  private cosine = 0;
  private sure = 0;
  private rung: AwarenessLevel = 'UNAWARE';
  /** How many multiples of noteEvery were passed. */
  private noted = 0;
  private wait: number;
  private over = false;
  private readonly last: Eye = { x: 0, y: 0, z: 0 };

  constructor(private readonly parts: SensesParts) {
    this.settings = parts.config;
    this.wait = parts.stagger * parts.config.interval;
    this.configure({});
  }

  get config(): Readonly<SensesConfig> {
    return this.settings;
  }

  /** 0 to 100. */
  get awareness(): number {
    return this.sure;
  }

  get level(): AwarenessLevel {
    return this.rung;
  }

  /** How far they see in their present state. */
  get reach(): number {
    const { range, alertRange, maxRange } = this.settings;
    const state = this.parts.state();
    return Math.min(maxRange, state === 'IDLE' || state === 'PATROL' ? range : alertRange);
  }

  /** Changes the senses of this one person. Throws, and changes nothing, when that makes no sense. */
  configure(changes: Partial<SensesConfig>): void {
    this.settings = sensesConfig(this.settings, changes);
    this.cosine = Math.cos((this.settings.fov * Math.PI) / 360) - ROUNDING;
  }

  /** NpcBrain calls it once in every step. */
  update(dt: number): void {
    if (this.over) return;
    this.wait -= dt;
    if (this.wait <= 0) this.look();
    // Whoever heard of it may have ended them.
    if (!this.over) this.feel(dt);
  }

  /** Ends them for good: nothing is looked at or told any more. */
  stop(): void {
    this.over = true;
  }

  // ---- Private

  private look(): void {
    const { now, parts, last, settings } = this;
    const { interval, farInterval, closeRange } = settings;
    const player = this.attentive ? parts.player() : null;
    now.ray = false;
    if (!player) {
      this.wait = Math.max(0, this.wait + interval);
      this.notice(false, false, false);
      return;
    }
    const { x, y, z, yaw } = parts.body;
    const [dx, dz] = [player.x - x, player.z - z];
    const distance = Math.hypot(dx, dz);
    const { reach } = this;
    now.distance = distance;
    last.x = player.x;
    last.y = player.y;
    last.z = player.z;
    // Whoever is far away cannot be here before the next look.
    this.wait = Math.max(0, this.wait + clamp((distance - reach) / CLOSING_SPEED, interval, farInterval));

    // The share of the way to the player that leads straight ahead is the cosine of the angle between the two.
    const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const posture = parts.posture?.() ?? null;
    const facing = posture?.allRound || ahead >= distance * this.cosine;
    const inVision = distance <= closeRange || (distance <= reach && facing);
    let visible = false;
    if (inVision) {
      now.ray = true;
      Object.assign(this.chest, { x: player.x, y: player.y + PLAYER_CHEST, z: player.z });
      // What sees them they see: whoever crouches behind something looks out for their knees as well.
      for (const height of posture?.heights ?? [parts.eyes]) {
        Object.assign(this.eye, { x, y: y + height, z });
        visible = parts.sight.clear(this.eye, this.chest);
        if (visible) break;
      }
    }
    this.notice(inVision, visible, visible && distance <= closeRange * (now.close ? STILL_CLOSE : 1));
  }

  /** Takes in the result of a look, and tells what is new about it. */
  private notice(inVision: boolean, visible: boolean, close: boolean): void {
    const { now } = this;
    const { inVision: wasIn, visible: wasVisible, close: wasClose } = now;
    now.inVision = inVision;
    now.visible = visible;
    now.close = close;
    if (inVision && !wasIn) this.tell('PLAYER_ENTERED_VISION');
    if (visible && !wasVisible) this.tell('PLAYER_VISIBLE');
    if (close && !wasClose) this.tell('PLAYER_CLOSE');
    if (!visible && wasVisible) this.tell('PLAYER_LOST');
    if (!inVision && wasIn) this.tell('PLAYER_LEFT_VISION');
  }

  private feel(dt: number): void {
    const { now, settings } = this;
    const { rise, fall, closeRise, farRise, closeRange, noteEvery } = settings;
    if (now.visible) {
      const far = clamp((now.distance - closeRange) / Math.max(this.reach - closeRange, ROUNDING), 0, 1);
      this.sure = Math.min(FULL, this.sure + rise * (now.close ? closeRise : lerp(1, farRise, far)) * dt);
    } else if (this.sure > 0) this.sure = Math.max(0, this.sure - fall * dt);
    else return;

    const notes = Math.floor(this.sure / noteEvery + ROUNDING);
    const more = notes > this.noted;
    this.noted = notes;
    if (more) this.tell('AWARENESS_INCREASED');
    const level = this.levelOf(this.sure);
    if (level === this.rung) return;
    this.rung = level;
    this.tell('AWARENESS_LEVEL_CHANGED');
  }

  private levelOf(awareness: number): AwarenessLevel {
    const { SUSPICIOUS, ALERT, FULLY_AWARE } = this.settings.levels;
    if (awareness >= FULLY_AWARE) return 'FULLY_AWARE';
    if (awareness >= ALERT) return 'ALERT';
    return awareness >= SUSPICIOUS ? 'SUSPICIOUS' : 'UNAWARE';
  }

  private tell(type: SenseEventType): void {
    // Whoever heard of the event before may have sent them home.
    if (this.over) return;
    const { parts, last, now, sure: awareness, rung: level } = this;
    const { distance } = now;
    parts.tell({ type, id: parts.id, player: { ...last }, distance, awareness, level, at: parts.clock() });
  }
}
