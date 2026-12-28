import * as THREE from 'three';
import type { PartTransform } from '../characters/shapes';
import type { Rng } from '../core/random';
import { Batch } from './Batch';
import { PREFABS, type PrefabName } from './kit/prefabs';
import { SignAtlas } from './SignAtlas';
import type { SignLook } from './signPainter';
import { createStreetMaterial, type Surface } from './surfaces';
import type { Box, HidingSpot } from './types';
import { toViewBox, type ViewBox } from './viewBlockers';

/** The street is merged in squares of this size, so that what is out of the picture is not drawn. */
const SQUARE = 26;
/** Instanced things are kept in larger squares: each costs a draw call for every kind of thing in it. */
const WIDE_SQUARE = 40;
/** Small things are not drawn when their square begins farther away than this, at full detail. */
const SMALL_REACH = 40;

export interface PutOptions extends PartTransform {
  /** What it is made of; without it, plain paint. */
  of?: Surface;
  /** Too small to matter from afar. It casts no shadow and never blocks the view. */
  small?: boolean;
  /** False: the camera may go through. */
  view?: boolean;
}

export interface ManyOptions {
  ry?: number;
  /** One factor, or one for each axis. */
  size?: number | readonly [x: number, y: number, z: number];
  /** Tints the whole thing. */
  color?: string;
}

/**
 * A place to build at, with its own origin and direction. Everything is given relative to it: +x to the right and +z
 * toward whoever looks at its front.
 */
export interface Place {
  /** Chance for decoration only. */
  readonly rand: Rng;
  /** Adds a coloured shape to the merged street. */
  put: (shape: THREE.BufferGeometry, color: string, x: number, y: number, z: number, o?: PutOptions) => void;
  /** Adds one of the ready-made things that stand about in numbers. All of a kind are drawn at once. */
  many: (kind: PrefabName, x: number, y: number, z: number, o?: ManyOptions) => void;
  /** A painted sign, w by h, facing +z. */
  sign: (look: SignLook, x: number, y: number, z: number, w: number, h: number, o?: PartTransform) => void;
  /** A wall to bump into, centred at x, z. */
  block: (x: number, z: number, w: number, d: number) => void;
  /** Something the camera must not enter, for shapes that do not go through put(). */
  blockView: (box: ViewBox) => void;
  /** A hiding place at x, z; whoever is there leans out by px, pz to look. */
  hide: (x: number, z: number, px: number, pz: number) => void;
  /** Another place, seen from this one. ry: a turn to the left, in radians. */
  at: (x: number, y: number, z: number, ry?: number) => Place;
}

/** What the districts are drawn with: a place whose origin is the middle of the map. */
export interface StreetBuilder extends Place {
  readonly scene: THREE.Scene;
  readonly shadows: boolean;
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
  /** Leaves out the small things that are far from the camera. detail: 1 for all of the reach, less for slow devices. */
  thinOut: (camera: THREE.Vector3, detail: number) => void;
  dispose: () => void;
}

/** One kind of instanced thing within one square. */
interface Crowd {
  kind: PrefabName;
  matrices: THREE.Matrix4[];
  colors: (string | undefined)[];
}

export function createStreetBuilder(scene: THREE.Scene, shadows: boolean, rand: Rng): StreetBuilder & BuiltStreet {
  const squares = new Map<string, { large: Batch; small: Batch }>();
  const crowds = new Map<string, Crowd>();
  const boxes: Box[] = [];
  const spots: HidingSpot[] = [];
  const viewBoxes: ViewBox[] = [];
  const signs = new SignAtlas();
  const street = createStreetMaterial();
  /** Meshes of small things with the circle they are in. */
  const far: { mesh: THREE.Mesh; x: number; z: number; r: number }[] = [];

  const squareAt = (x: number, z: number) => {
    const key = `${Math.floor(x / SQUARE)}|${Math.floor(z / SQUARE)}`;
    const known = squares.get(key);
    if (known) return known;
    const made = { large: new Batch(), small: new Batch() };
    squares.set(key, made);
    return made;
  };
  const transform = (x: number, y: number, z: number, o: PartTransform) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1),
    );
  /** The box round a flat box after it was turned. */
  const turned = (frame: THREE.Matrix4, box: ViewBox): ViewBox => {
    const { min, max } = new THREE.Box3(
      new THREE.Vector3(box.x0, box.y0, box.z0),
      new THREE.Vector3(box.x1, box.y1, box.z1),
    ).applyMatrix4(frame);
    return { x0: min.x, x1: max.x, y0: min.y, y1: max.y, z0: min.z, z1: max.z };
  };

  const placeAt = (frame: THREE.Matrix4): Place => ({
    rand,
    put(shape, color, x, y, z, o = {}) {
      shape.applyMatrix4(transform(x, y, z, o).premultiply(frame));
      shape.computeBoundingBox();
      const bounds = shape.boundingBox!;
      const middle = bounds.getCenter(new THREE.Vector3());
      const { large, small } = squareAt(middle.x, middle.z);
      (o.small ? small : large).add(shape, color, o.of ?? 'plain');
      const box = o.small || o.view === false ? null : toViewBox(bounds);
      if (box) viewBoxes.push(box);
    },
    many(kind, x, y, z, { ry = 0, size = 1, color } = {}) {
      const [sx, sy, sz] = typeof size === 'number' ? [size, size, size] : size;
      const matrix = transform(x, y, z, { ry, sx, sy, sz }).premultiply(frame);
      const [wx, wz] = [matrix.elements[12], matrix.elements[14]];
      const key = `${kind}|${Math.floor(wx / WIDE_SQUARE)}|${Math.floor(wz / WIDE_SQUARE)}`;
      let crowd = crowds.get(key);
      if (!crowd) crowds.set(key, (crowd = { kind, matrices: [], colors: [] }));
      crowd.matrices.push(matrix);
      crowd.colors.push(color);
    },
    sign(look, x, y, z, w, h, o = {}) {
      signs.add(look, w, h, transform(x, y, z, o).premultiply(frame));
    },
    block(x, z, w, d) {
      const flat = { x0: x - w / 2, x1: x + w / 2, y0: 0, y1: 1, z0: z - d / 2, z1: z + d / 2 };
      const { x0, x1, z0, z1 } = turned(frame, flat);
      boxes.push({ x0, x1, z0, z1 });
    },
    blockView(box) {
      viewBoxes.push(turned(frame, box));
    },
    hide(x, z, px, pz) {
      const spot = new THREE.Vector3(x, 0, z).applyMatrix4(frame);
      const lean = new THREE.Vector3(x + px, 0, z + pz).applyMatrix4(frame).sub(spot);
      spots.push({ x: spot.x, z: spot.z, px: lean.x, pz: lean.z, user: null });
    },
    at: (x, y, z, ry = 0) => placeAt(transform(x, y, z, { ry }).premultiply(frame)),
  });

  const addMesh = (mesh: THREE.Mesh, small: boolean) => {
    // Nothing here ever moves.
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = shadows && !small;
    mesh.receiveShadow = shadows;
    scene.add(mesh);
    if (!small) return;
    if (mesh instanceof THREE.InstancedMesh) mesh.computeBoundingSphere();
    const sphere = mesh instanceof THREE.InstancedMesh ? mesh.boundingSphere! : mesh.geometry.boundingSphere!;
    far.push({ mesh, x: sphere.center.x, z: sphere.center.z, r: sphere.radius });
  };

  return {
    ...placeAt(new THREE.Matrix4()),
    scene,
    shadows,
    boxes,
    spots,
    viewBoxes,
    finish() {
      for (const { large, small } of squares.values()) {
        if (!large.empty) addMesh(new THREE.Mesh(large.build(), street.material), false);
        if (!small.empty) addMesh(new THREE.Mesh(small.build(), street.material), true);
      }
      const shapes = new Map<PrefabName, THREE.BufferGeometry>();
      const tint = new THREE.Color();
      for (const { kind, matrices, colors } of crowds.values()) {
        const { draw, small, shadow } = PREFABS[kind];
        let shape = shapes.get(kind);
        if (!shape) {
          const batch = new Batch();
          draw((part, color, x, y, z, o = {}) => {
            batch.add(part.applyMatrix4(transform(x, y, z, o)), color, o.of ?? 'plain');
          });
          shapes.set(kind, (shape = batch.build()));
        }
        const mesh = new THREE.InstancedMesh(shape, street.material, matrices.length);
        matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
        if (colors.some(Boolean)) colors.forEach((c, i) => mesh.setColorAt(i, tint.set(c ?? '#ffffff')));
        addMesh(mesh, small);
        mesh.castShadow = shadows && shadow;
      }
      for (const mesh of signs.finish()) scene.add(mesh);
    },
    repaint: () => signs.repaint(),
    thinOut({ x, z }, detail) {
      for (const f of far) f.mesh.visible = Math.hypot(f.x - x, f.z - z) - f.r < SMALL_REACH * detail;
    },
    dispose: () => street.dispose(),
  };
}
