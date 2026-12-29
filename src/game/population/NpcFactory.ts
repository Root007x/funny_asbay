import { variedAppearance } from '../characters/npc/appearance';
import { NPC_DEFINITIONS, NPC_IDS } from '../characters/npc/definitions';
import type { NpcAssets } from '../characters/npc/NpcAssets';
import type { NpcId } from '../characters/npc/types';
import type { Rng } from '../core/random';
import { pickWeighted, type SpawnPlace } from './SpawnPlaces';
import { StreetNpc } from './StreetNpc';

/** Nobody starts in step with anybody else. */
const HEAD_START = 4;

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

  /** Makes somebody who stands ready in their place, but is in no scene yet. */
  make(kind: NpcId, place: SpawnPlace, random: Rng): StreetNpc {
    const character = this.assets.create(kind, variedAppearance(NPC_DEFINITIONS[kind], random));
    const npc = new StreetNpc(`npc-${++this.made}`, character, place);
    const { root } = character;
    root.position.set(place.x, place.y, place.z);
    root.rotation.y = place.yaw;
    character.enter('IDLE', 0);
    character.update(random() * HEAD_START);
    npc.advance('INITIALIZED');
    return npc;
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
