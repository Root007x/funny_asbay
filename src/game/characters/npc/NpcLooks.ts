import * as THREE from 'three';
import type { Model } from '../../assets/ModelLoader';
import type { NpcAppearance } from './types';

/** What the model files say about their shapes; written by tools/character/bake.ts. */
interface ShapeNotes {
  /** Which points have a colour that may be changed, and the colour they were given. */
  slots?: Readonly<Record<string, { color: string; from: number; count: number }>>;
  /** Which corners belong to hair and accessories. They come after everything that everybody wears. */
  pieces?: Readonly<Record<string, readonly [from: number, count: number]>>;
}

type MeshName = 'Body' | 'Face';

const shapeOf = (model: Model, mesh: MeshName) => (model.scene.getObjectByName(mesh) as THREE.SkinnedMesh).geometry;
const notesOf = (shape: THREE.BufferGeometry) => shape.userData as ShapeNotes;

/** What can be coloured and worn in a model, as its file says. */
export function partsOf(model: Model): { slots: ReadonlySet<string>; pieces: ReadonlySet<string> } {
  const notes = (['Body', 'Face'] as const).map((mesh) => notesOf(shapeOf(model, mesh)));
  return {
    slots: new Set(notes.flatMap((n) => Object.keys(n.slots ?? {}))),
    pieces: new Set(notes.flatMap((n) => Object.keys(n.pieces ?? {}))),
  };
}

/** Only the corners of what is worn. */
function wornIndex(shape: THREE.BufferGeometry, worn: ReadonlySet<string>): THREE.BufferAttribute {
  const all = shape.index!.array as Uint16Array;
  const pieces = Object.entries(notesOf(shape).pieces ?? {});
  const everybody = Math.min(all.length, ...pieces.map(([, [from]]) => from));
  const ranges = [[0, everybody] as const, ...pieces.filter(([name]) => worn.has(name)).map(([, range]) => range)];
  const index = new Uint16Array(ranges.reduce((sum, [, count]) => sum + count, 0));
  let at = 0;
  for (const [from, count] of ranges) {
    index.set(all.subarray(from, from + count), at);
    at += count;
  }
  return new THREE.BufferAttribute(index, 1);
}

/** The colours with some changed, or the model's own when none of them is. The soft shade in the folds stays. */
function dyed(shape: THREE.BufferGeometry, colors: NpcAppearance['colors']): THREE.BufferAttribute {
  const own = shape.attributes.color as THREE.BufferAttribute;
  let mine: THREE.BufferAttribute | null = null;
  for (const [slot, { color, from, count }] of Object.entries(notesOf(shape).slots ?? {})) {
    if (!colors[slot] || colors[slot] === color) continue;
    mine ??= own.clone();
    const was = new THREE.Color(color).toArray();
    const wanted = new THREE.Color(colors[slot]).toArray();
    // Its strongest part tells best how dark a point was painted.
    const strongest = was.indexOf(Math.max(...was));
    for (let i = from; i < from + count; i++) {
      const shade = own.getComponent(i, strongest) / was[strongest];
      for (let k = 0; k < 3; k++) mine.setComponent(i, k, Math.min(1, wanted[k] * shade));
    }
  }
  return mine ?? own;
}

/** The shapes of one look. */
export interface Look {
  readonly body: THREE.BufferGeometry;
  readonly face: THREE.BufferGeometry;
}

interface Entry extends Look {
  key: string;
  users: number;
}

/**
 * The looks of one model that are worn at the moment. Those who look the same share one, and all looks share the
 * points, normals and joints of the model: only the list of triangles, and the colours if they differ, are a look's own.
 */
export class NpcLooks {
  private readonly looks = new Map<string, Entry>();

  constructor(private readonly model: Model) {}

  /** How many different looks are worn. */
  get size(): number {
    return this.looks.size;
  }

  /** Give it back with release() when nobody wears it any more. */
  take({ hair, accessories, colors }: NpcAppearance): Look {
    const key = JSON.stringify([hair, [...accessories].sort(), Object.entries(colors).sort()]);
    let look = this.looks.get(key);
    if (!look) {
      const worn = new Set([hair, ...accessories]);
      const make = (mesh: MeshName) => {
        const shape = shapeOf(this.model, mesh);
        const mine = new THREE.BufferGeometry();
        for (const [name, attribute] of Object.entries(shape.attributes)) mine.setAttribute(name, attribute);
        mine.setAttribute('color', dyed(shape, colors));
        mine.setIndex(wornIndex(shape, worn));
        return mine;
      };
      look = { key, users: 0, body: make('Body'), face: make('Face') };
      this.looks.set(key, look);
    }
    look.users++;
    return look;
  }

  release(look: Look): void {
    const entry = look as Entry;
    if (this.looks.get(entry.key) !== entry || --entry.users > 0) return;
    this.looks.delete(entry.key);
    this.free(entry);
  }

  dispose(): void {
    for (const look of [...this.looks.values()]) {
      this.looks.delete(look.key);
      this.free(look);
    }
  }

  /**
   * Freeing a shape also frees its attributes in the graphics card. While others still draw with the shared ones, they
   * are taken out first; the last look takes them along.
   */
  private free({ body, face }: Look): void {
    const shapes = [
      [body, shapeOf(this.model, 'Body')],
      [face, shapeOf(this.model, 'Face')],
    ];
    for (const [mine, shared] of shapes) {
      if (this.looks.size)
        for (const [name, attribute] of Object.entries(shared.attributes))
          if (mine.attributes[name] === attribute) mine.deleteAttribute(name);
      mine.dispose();
    }
  }
}
