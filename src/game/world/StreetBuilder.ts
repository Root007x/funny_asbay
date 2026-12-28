import * as THREE from 'three';
import { Parts, type PartTransform } from '../characters/shapes';
import type { Rng } from '../core/random';
import { paintPanel, panelCanvas, penOf, type PanelStyle } from './paint';
import type { Box, HidingSpot } from './types';
import { toViewBox, type ViewBox } from './viewBlockers';

/** The street is merged in slices this wide, so each lights and culls well. */
const SLICE = 24;

export type SignStyle = PanelStyle & { rx?: number; ry?: number };

/** What the districts are drawn with. */
export interface StreetBuilder {
  readonly scene: THREE.Scene;
  readonly shadows: boolean;
  /** Chance for decoration only. */
  readonly rand: Rng;
  /** Adds a coloured shape to the merged street. */
  put: (shape: THREE.BufferGeometry, color: string, x: number, y: number, z: number, o?: PartTransform) => void;
  /** A flat piece of ground. */
  flat: (x: number, z: number, w: number, d: number, color: string, y?: number) => void;
  /** A wall to bump into, centred at x, z. */
  block: (x: number, z: number, w: number, d: number) => void;
  /** Something the camera must not enter, for shapes that do not go through put(). */
  blockView: (box: ViewBox) => void;
  /** A hiding place at x, z; whoever is there leans out by px, pz to look. */
  hide: (x: number, z: number, px: number, pz: number) => void;
  /** A painted sign. */
  sign: (words: string, x: number, y: number, z: number, w: number, h: number, o?: SignStyle) => void;
}

export interface BuiltStreet {
  boxes: Box[];
  spots: HidingSpot[];
  /** Everything large that was put, for the camera. Complete once finished. */
  viewBoxes: ViewBox[];
  /** Merges everything that was put into the scene. */
  finish: () => void;
  /** Paints every sign again, once the game's own Bengali font has loaded. */
  repaint: () => void;
}

export function createStreetBuilder(scene: THREE.Scene, shadows: boolean, rand: Rng): StreetBuilder & BuiltStreet {
  const slices = new Map<number, Parts>();
  const boxes: Box[] = [];
  const spots: HidingSpot[] = [];
  const viewBoxes: ViewBox[] = [];
  const signs: { texture: THREE.CanvasTexture<HTMLCanvasElement>; style: PanelStyle }[] = [];

  const sliceAt = (x: number) => {
    const key = Math.floor((x + 70) / SLICE);
    const known = slices.get(key);
    if (known) return known;
    const slice = new Parts();
    slices.set(key, slice);
    return slice;
  };
  const put: StreetBuilder['put'] = (shape, color, x, y, z, o) => {
    const box = toViewBox(sliceAt(x).add(shape, color, x, y, z, o).lastBounds);
    if (box) viewBoxes.push(box);
  };

  return {
    scene,
    shadows,
    rand,
    boxes,
    spots,
    viewBoxes,
    put,
    flat(x, z, w, d, color, y = 0) {
      const end = x + w / 2;
      for (let a = x - w / 2; a < end - 0.01; a += SLICE) {
        const width = Math.min(SLICE, end - a);
        put(new THREE.BoxGeometry(width + 0.04, 0.1, d), color, a + width / 2, y - 0.05, z);
      }
    },
    block(x, z, w, d) {
      boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    },
    blockView(box) {
      viewBoxes.push(box);
    },
    hide(x, z, px, pz) {
      spots.push({ x, z, px, pz, user: null });
    },
    sign(words, x, y, z, w, h, o = {}) {
      const style = { words, ...o };
      const texture = new THREE.CanvasTexture(panelCanvas(Math.round((128 * w) / h), 128, style));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      signs.push({ texture, style });
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide }),
      );
      mesh.position.set(x, y, z);
      mesh.rotation.set(o.rx || 0, o.ry || 0, 0);
      scene.add(mesh);
    },
    finish() {
      const material = new THREE.MeshLambertMaterial({ vertexColors: true });
      for (const slice of slices.values()) {
        const mesh = new THREE.Mesh(slice.build(), material);
        mesh.castShadow = mesh.receiveShadow = shadows;
        scene.add(mesh);
      }
    },
    repaint() {
      for (const { texture, style } of signs) {
        const canvas = texture.image;
        paintPanel(penOf(canvas), canvas.width, canvas.height, style);
        texture.needsUpdate = true;
      }
    },
  };
}
