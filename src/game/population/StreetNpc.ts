import type { NpcBrain } from '../ai/NpcBrain';
import type { NpcBody } from '../ai/NpcMover';
import type { NpcCharacter } from '../characters/npc/NpcCharacter';
import { lerp, lerpAngle, markPrevious } from '../core/math';
import type { SpawnPlace } from './SpawnPlaces';

/** From being made to being gone. It only ever goes forward. */
export const NPC_LIFE = ['CREATED', 'INITIALIZED', 'ACTIVE', 'DESPAWNING', 'DISPOSED'] as const;
export type NpcLife = (typeof NPC_LIFE)[number];

/** One person of the population, with everything that is theirs alone. NpcFactory makes them and takes them back. */
export class StreetNpc {
  /** Seconds since they came out. */
  age = 0;
  private stage: NpcLife = 'CREATED';

  constructor(
    /** Never given to anybody else while the game runs. */
    readonly id: string,
    readonly character: NpcCharacter,
    /** Where they appeared. */
    readonly place: SpawnPlace,
    /** Where they are now. The figure follows when it is drawn. */
    readonly body: NpcBody,
    readonly brain: NpcBrain,
  ) {}

  get life(): NpcLife {
    return this.stage;
  }

  /** Goes on to a later stage. False, and nothing happens, if it was reached before: so nothing is done twice. */
  advance(to: NpcLife): boolean {
    if (NPC_LIFE.indexOf(to) <= NPC_LIFE.indexOf(this.stage)) return false;
    this.stage = to;
    // Whoever is about to go has nothing on their mind any more.
    if (to === 'DESPAWNING' || to === 'DISPOSED') this.brain.stop();
    return true;
  }

  update(dt: number): void {
    if (this.stage !== 'ACTIVE') return;
    const { body } = this;
    this.age += dt;
    markPrevious(body);
    body.py = body.y;
    body.pyaw = body.yaw;
    // The clips first: one that ends in this step and the state that lasts as long then change together. The mind last,
    // because somebody who hears of a change may send them home.
    this.character.update(dt);
    this.brain.update(dt);
  }

  /** Puts the figure between the last two steps. */
  draw(alpha: number): void {
    const { body, character } = this;
    character.root.position.set(
      lerp(body.px, body.x, alpha),
      lerp(body.py, body.y, alpha),
      lerp(body.pz, body.z, alpha),
    );
    character.root.rotation.y = lerpAngle(body.pyaw, body.yaw, alpha);
  }
}
