import type { NpcCharacter } from '../characters/npc/NpcCharacter';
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
  ) {}

  get life(): NpcLife {
    return this.stage;
  }

  /** Goes on to a later stage. False, and nothing happens, if it was reached before: so nothing is done twice. */
  advance(to: NpcLife): boolean {
    if (NPC_LIFE.indexOf(to) <= NPC_LIFE.indexOf(this.stage)) return false;
    this.stage = to;
    return true;
  }

  update(dt: number): void {
    this.age += dt;
    this.character.update(dt);
  }
}
