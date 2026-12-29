import { NpcBrain, type BrainParts } from '../ai/NpcBrain';
import { variedAppearance } from '../characters/npc/appearance';
import { NPC_DEFINITIONS, NPC_IDS } from '../characters/npc/definitions';
import type { NpcAssets } from '../characters/npc/NpcAssets';
import type { NpcId } from '../characters/npc/types';
import { mulberry, type Rng } from '../core/random';
import { pickWeighted, type SpawnPlace } from './SpawnPlaces';
import { StreetNpc } from './StreetNpc';

/** Nobody starts in step with anybody else. */
const HEAD_START = 4;
/** Multiples of the golden ratio, without what is before the point, lie evenly spread however many there are. */
const GOLDEN = 0.618034;

/** What the minds of people need from around them. */
export type Surroundings = Pick<
  BrainParts,
  | ('config' | 'collision' | 'planner' | 'covers' | 'hider' | 'player' | 'sight' | 'clock' | 'inTheWay' | 'neighbours')
  | ('changed' | 'refused' | 'sensed')
>;

/** Puts people together out of what NpcAssets has: chooses who, dresses them and stands them in their place. */
export class NpcFactory {
  private made = 0;

  private coming: Promise<number> | null = null;

  constructor(
    private readonly assets: NpcAssets,
    private readonly cast: readonly NpcId[] = NPC_IDS,
    /** Milliseconds between two models. Reading one takes a moment, and in between the game draws. */
    private readonly pause = 40,
  ) {}

  /**
   * Loads the models that are not here yet, one after another: all at once, a slow phone stands still for a moment.
   * Gives the number that can be used; never fails. wanted: asked before each one.
   */
  load(wanted: () => boolean): Promise<number> {
    this.coming ??= this.loadEach(wanted).finally(() => (this.coming = null));
    return this.coming;
  }

  /** Whose model can be used. */
  ready(id: NpcId): boolean {
    return this.cast.includes(id) && this.assets.state(id) === 'ready';
  }

  /** Somebody of whom fewer than `most` are out, rather one who is not out at all; or null. */
  choose(out: ReadonlyMap<NpcId, number>, most: number, random: Rng): NpcId | null {
    const weight = (id: NpcId) => {
      const count = out.get(id) ?? 0;
      return this.ready(id) && count < most ? 1 / (1 + count) ** 2 : 0;
    };
    return pickWeighted(this.cast, weight, random);
  }

  /** Makes somebody who stands ready in their place, but is in no scene yet. Their mind begins in IDLE. */
  make(kind: NpcId, place: SpawnPlace, random: Rng, around: Surroundings): StreetNpc {
    const id = `npc-${++this.made}`;
    const character = this.assets.create(kind, variedAppearance(NPC_DEFINITIONS[kind], random));
    try {
      const { x, y, z, yaw } = place;
      const body = { x, y, z, yaw, px: x, py: y, pz: z, pyaw: yaw };
      const seed = Math.floor(random() * 2 ** 32);
      const brain = new NpcBrain({
        ...around,
        id,
        character,
        body,
        spawn: place,
        random: mulberry(seed),
        // Another series from the same seed.
        whim: mulberry(seed ^ 0x5bd1e995),
        stagger: (this.made * GOLDEN) % 1,
      });
      const npc = new StreetNpc(id, character, place, body, brain);
      npc.turn = this.made;
      npc.draw(1);
      brain.start();
      character.update(random() * HEAD_START);
      npc.advance('INITIALIZED');
      return npc;
    } catch (error) {
      this.assets.release(character);
      throw error;
    }
  }

  /** Stops the movements, takes the figure out of its scene and frees what only it used. Twice does no harm. */
  takeBack(npc: StreetNpc): void {
    if (npc.advance('DISPOSED')) this.assets.release(npc.character);
  }

  private async loadEach(wanted: () => boolean): Promise<number> {
    for (const id of this.cast) {
      if (this.ready(id)) continue;
      if (!wanted()) break;
      await this.assets.preload([id]);
      await new Promise((resolve) => setTimeout(resolve, this.pause));
    }
    return this.cast.filter((id) => this.ready(id)).length;
  }
}
