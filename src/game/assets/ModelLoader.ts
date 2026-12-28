import type * as THREE from 'three';

/** A model from a file: a scene to copy from, and its movements by name. */
export interface Model {
  scene: THREE.Group;
  clips: ReadonlyMap<string, THREE.AnimationClip>;
}

/**
 * Loads .glb models, each only once however often it is asked for. The loading code itself comes with the first
 * model, so the game starts without waiting for it.
 */
export class ModelLoader {
  private readonly models = new Map<string, Promise<Model>>();

  /** url: below public/. Rejects when the file is missing or broken; a later call then tries again. */
  load(url: string): Promise<Model> {
    let model = this.models.get(url);
    if (!model) {
      model = this.fetch(url);
      this.models.set(url, model);
      model.catch(() => this.models.delete(url));
    }
    return model;
  }

  /** Frees every model, also those still on their way. */
  dispose(): void {
    for (const model of this.models.values()) {
      model.then(({ scene }) => scene.traverse((o) => (o as Partial<THREE.Mesh>).geometry?.dispose())).catch(() => {});
    }
    this.models.clear();
  }

  private async fetch(url: string): Promise<Model> {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { scene, animations } = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + url);
    return { scene, clips: new Map(animations.map((clip) => [clip.name, clip])) };
  }
}
