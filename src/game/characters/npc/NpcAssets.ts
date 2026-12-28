import type { Model, ModelLoader } from '../../assets/ModelLoader';
import { bodyLacks } from '../modelBody';
import { dressed } from './appearance';
import { NPC_DEFINITIONS } from './definitions';
import { NpcCharacter } from './NpcCharacter';
import { NpcLooks, partsOf } from './NpcLooks';
import type { NpcAppearance, NpcDefinition, NpcId } from './types';

type Definitions = Readonly<Partial<Record<NpcId, NpcDefinition>>>;

export type NpcAssetState = 'absent' | 'loading' | 'ready' | 'failed';

export interface NpcAssetStats {
  ready: NpcId[];
  loading: NpcId[];
  failed: NpcId[];
  /** Characters that have been made and not given back. */
  active: number;
  /** Different looks among them. */
  looks: number;
}

interface Asset {
  state: NpcAssetState;
  model: Model | null;
  looks: NpcLooks | null;
  active: Set<NpcCharacter>;
  error: Error | null;
  coming: Promise<void> | null;
}

/** Says where a model file does not keep what its definition promises, or nothing. */
export function npcLacks(model: Model, { clips, hairstyles, accessories, colorVariations }: NpcDefinition): string[] {
  const missing = bodyLacks(model, ['hips', 'head']);
  // Without its meshes there is nothing to read the rest from.
  if (missing.length) return missing;
  const { slots, pieces } = partsOf(model);
  return [
    ...clips.filter((name) => !model.clips.has(name)).map((name) => `the clip "${name}"`),
    ...[...hairstyles, ...accessories].filter((name) => !pieces.has(name)).map((name) => `the piece "${name}"`),
    ...Object.keys(colorVariations)
      .filter((name) => !slots.has(name))
      .map((name) => `the colour "${name}"`),
  ];
}

/**
 * Everything the street characters are made of. A model is loaded when it is first asked for, once, and stays until
 * unload() or dispose(). Any number of characters can be made from it at once, without waiting.
 */
export class NpcAssets {
  private readonly assets = new Map<NpcId, Asset>();
  private disposed = false;

  constructor(
    private readonly models: ModelLoader,
    private readonly shadows: boolean,
    private readonly definitions: Definitions = NPC_DEFINITIONS,
  ) {}

  /** Rejects when the file is missing, broken or not as defined; asked again, it tries again. */
  load(id: NpcId): Promise<void> {
    const asset = this.asset(id);
    if (asset.state !== 'ready') asset.coming ??= this.fetch(id, asset);
    return asset.coming ?? Promise.resolve();
  }

  /** Loads several at the same time. Never rejects: gives those that are ready, and warns about the others. */
  async preload(ids: readonly NpcId[]): Promise<NpcId[]> {
    await Promise.allSettled(ids.map((id) => this.load(id)));
    return ids.filter((id) => this.state(id) === 'ready');
  }

  state(id: NpcId): NpcAssetState {
    return this.assets.get(id)?.state ?? 'absent';
  }

  /** Why a model could not be used, or null. */
  error(id: NpcId): Error | null {
    return this.assets.get(id)?.error ?? null;
  }

  /** A new character, not yet in any scene. Its model has to be ready. */
  create(id: NpcId, changes?: Partial<NpcAppearance>): NpcCharacter {
    const definition = this.define(id);
    const { model, looks, active } = this.asset(id);
    if (!model || !looks) throw new Error(`The model of "${id}" is not loaded.`);
    const appearance = dressed(definition, changes);
    const { hairstyles, accessories } = definition;
    const { slots } = partsOf(model);
    const unknown = [
      ...[appearance.hair].filter((name) => !hairstyles.includes(name)),
      ...appearance.accessories.filter((name) => !accessories.includes(name)),
      ...Object.keys(appearance.colors).filter((name) => !slots.has(name)),
    ];
    if (unknown.length) throw new Error(`"${id}" has no ${unknown.map((name) => `"${name}"`).join(', ')}.`);
    const npc = new NpcCharacter(definition, appearance, looks.take(appearance), model, this.shadows);
    active.add(npc);
    return npc;
  }

  /** Takes a character out of the scene and frees what only it used. */
  release(npc: NpcCharacter): void {
    const asset = this.asset(npc.definition.id);
    if (!asset.active.delete(npc)) return;
    npc.dispose();
    asset.looks?.release(npc.look);
  }

  /** Forgets a model. False, and nothing happens, while characters are made of it. */
  unload(id: NpcId): boolean {
    const asset = this.assets.get(id);
    if (!asset) return true;
    if (asset.active.size) return false;
    asset.looks?.dispose();
    this.models.unload(this.define(id).model);
    this.assets.delete(id);
    return true;
  }

  stats(): NpcAssetStats {
    const all = [...this.assets];
    const having = (state: NpcAssetState) => all.filter(([, a]) => a.state === state).map(([id]) => id);
    return {
      ...{ ready: having('ready'), loading: having('loading'), failed: having('failed') },
      active: all.reduce((sum, [, a]) => sum + a.active.size, 0),
      looks: all.reduce((sum, [, a]) => sum + (a.looks?.size ?? 0), 0),
    };
  }

  /** Takes every character away and forgets every model. */
  dispose(): void {
    this.disposed = true;
    for (const [id, { active }] of [...this.assets]) {
      for (const npc of [...active]) this.release(npc);
      this.unload(id);
    }
  }

  private define(id: NpcId): NpcDefinition {
    const definition = this.definitions[id];
    if (!definition) throw new Error(`Nobody is defined as "${id}".`);
    return definition;
  }

  private asset(id: NpcId): Asset {
    let asset = this.assets.get(id);
    if (!asset) {
      this.define(id);
      asset = { state: 'absent', model: null, looks: null, active: new Set(), error: null, coming: null };
      this.assets.set(id, asset);
    }
    return asset;
  }

  private async fetch(id: NpcId, asset: Asset): Promise<void> {
    const definition = this.define(id);
    const { model: url } = definition;
    asset.state = 'loading';
    asset.error = null;
    try {
      const model = await this.models.load(url);
      // Unloaded meanwhile: nobody waits for it any more.
      if (this.disposed || this.assets.get(id) !== asset) return;
      const missing = npcLacks(model, definition);
      if (missing.length) {
        this.models.unload(url);
        throw new Error(`${url} lacks ${missing.join(', ')}.`);
      }
      Object.assign(asset, { state: 'ready', model, looks: new NpcLooks(model) });
    } catch (cause) {
      const error = cause instanceof Error ? cause : new Error(String(cause));
      Object.assign(asset, { state: 'failed', error });
      if (!this.disposed) console.warn(`"${id}" cannot come out on the street.`, error);
      throw error;
    } finally {
      asset.coming = null;
    }
  }
}
