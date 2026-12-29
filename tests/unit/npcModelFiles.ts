import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ModelLoader, type Model } from '../../src/game/assets/ModelLoader';
import { NPC_DEFINITIONS, NPC_IDS } from '../../src/game/characters/npc/definitions';

/** The real models, by their addresses. Empty until readModels() is done. */
export const files = new Map<string, Buffer>();
export const models = new Map<string, Model>();

/** Reads every street character from public/. Call it in beforeAll. */
export async function readModels(): Promise<void> {
  await Promise.all(
    NPC_IDS.map(async (id) => {
      const url = NPC_DEFINITIONS[id].model;
      const file = readFileSync(`public/${url}`);
      const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
      const { scene, animations } = await new GLTFLoader().parseAsync(bytes, '');
      files.set(url, file);
      models.set(url, { scene, clips: new Map(animations.map((c) => [c.name, c])) });
    }),
  );
}

/** Loads from the files read above and counts how often. */
export class TestLoader extends ModelLoader {
  readonly asked: string[] = [];
  /** The addresses that cannot be loaded. */
  readonly broken = new Set<string>();
  protected override fetch(url: string): Promise<Model> {
    this.asked.push(url);
    if (this.broken.has(url)) return Promise.reject(new Error('404'));
    return Promise.resolve(models.get(url)!);
  }
}
