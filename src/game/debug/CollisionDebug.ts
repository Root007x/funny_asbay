import * as THREE from 'three';
import type { Game } from '../Game';
import { PLAYER_HEIGHT, PLAYER_RADIUS } from '../player/movement';
import { AREAS, type AreaKind } from '../world/areas';
import type { Collider } from '../world/collision/colliders';
import { CELL } from '../world/NavGrid';

/** Shows or hides the view. Works only where installCollisionDebug() was called. */
const KEY = 'KeyC';
/** What stops people at any height is drawn this high. */
const SHOWN_HEIGHT = 2.6;
/** Room for the round things of one event. */
const MOST_DYNAMIC = 32;
const ROUND = 20;

const COLORS = {
  solid: '#ff3b2f',
  /** Low enough to stand on. */
  low: '#ffd23c',
  boundary: '#ff4fd8',
  dynamic: '#35e0ff',
  player: '#ffffff',
  walkable: '#2fd36b',
  restricted: '#ff3b2f',
} as const;

const AREA_COLORS: Readonly<Record<AreaKind, string>> = {
  road: '#9aa5ff',
  pavement: '#ffffff',
  busStand: '#ff8a1f',
  seating: '#7b3fa0',
  market: '#ffd23c',
  residential: '#35c4c9',
  open: '#86bd52',
};

/** The corners of an obstacle seen from above. */
function outline(c: Collider): [x: number, z: number][] {
  if (c.r > 0)
    return Array.from({ length: ROUND }, (_, i) => {
      const a = (i / ROUND) * Math.PI * 2;
      return [c.x + Math.cos(a) * c.r, c.z + Math.sin(a) * c.r];
    });
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [
    c.x + a * c.hw * c.ux - b * c.hd * c.uz, //
    c.z + a * c.hw * c.uz + b * c.hd * c.ux,
  ]);
}

/** The edges of an upright shape: its outline below and above, joined at the corners. */
function edges(points: readonly (readonly [number, number])[], top: number, into: number[]): void {
  const uprights = Math.max(1, Math.floor(points.length / 4));
  points.forEach(([x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    into.push(x, 0.06, z, nx, 0.06, nz, x, top, z, nx, top, nz);
    if (i % uprights === 0) into.push(x, 0.06, z, x, top, z);
  });
}

/**
 * Draws what the game bumps into: obstacles, the edge of the world, its areas, where one can walk, and the player's
 * capsule. It only reads. Nothing of it exists until it is first shown, and hiding it takes everything away again.
 */
export class CollisionDebug {
  private group: THREE.Group | null = null;
  private capsule: THREE.Object3D | null = null;
  private rings: THREE.InstancedMesh | null = null;
  private readonly matrix = new THREE.Matrix4();

  constructor(private readonly game: Game) {}

  get shown(): boolean {
    return this.group !== null;
  }

  toggle(): void {
    if (this.group) this.hide();
    else this.show();
  }

  show(): void {
    if (this.group) return;
    const { stage, street, player } = this.game;
    const group = (this.group = new THREE.Group());
    group.name = 'collision debug';

    const lines = { solid: [] as number[], low: [] as number[], boundary: [] as number[] };
    for (const c of street.collision.statics) {
      const kind = c.kind === 'boundary' ? 'boundary' : Number.isFinite(c.top) ? 'low' : 'solid';
      edges(outline(c), Math.min(c.top, SHOWN_HEIGHT), lines[kind]);
    }
    for (const kind of ['solid', 'low', 'boundary'] as const) group.add(this.lines(lines[kind], COLORS[kind]));
    for (const { kind, x0, x1, z0, z1 } of AREAS) {
      const [a, b, c, d] = [x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1];
      const y = 0.12;
      const points = [a, y, c, b, y, c, b, y, c, b, y, d, b, y, d, a, y, d, a, y, d, a, y, c];
      group.add(this.lines(points, AREA_COLORS[kind]));
    }
    group.add(this.cells());

    const rings = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, ROUND, 1, true).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ color: COLORS.dynamic, wireframe: true }),
      MOST_DYNAMIC,
    );
    rings.frustumCulled = false;
    rings.count = 0;
    group.add((this.rings = rings));

    const shape = new THREE.CapsuleGeometry(PLAYER_RADIUS, PLAYER_HEIGHT - 2 * PLAYER_RADIUS, 4, 12);
    shape.translate(0, PLAYER_HEIGHT / 2, 0);
    const material = new THREE.MeshBasicMaterial({ color: COLORS.player, wireframe: true });
    this.capsule = new THREE.Mesh(shape, material);
    // It goes wherever the player is drawn.
    player.person.root.add(this.capsule);
    stage.scene.add(group);
    this.update();
  }

  hide(): void {
    const { group, capsule } = this;
    if (!group || !capsule) return;
    group.removeFromParent();
    capsule.removeFromParent();
    for (const root of [group, capsule])
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
        (o.geometry as THREE.BufferGeometry).dispose();
        (o.material as THREE.Material).dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
    this.group = this.capsule = this.rings = null;
  }

  /** Follows what moves. Call it once a frame; it does nothing while hidden. */
  update(): void {
    const { rings, matrix } = this;
    if (!rings) return;
    const { dynamic } = this.game.street.collision;
    rings.count = Math.min(dynamic.length, MOST_DYNAMIC);
    for (let i = 0; i < rings.count; i++) {
      const { x, z, r } = dynamic[i];
      rings.setMatrixAt(i, matrix.makeScale(r, SHOWN_HEIGHT, r).setPosition(x, 0, z));
    }
    rings.instanceMatrix.needsUpdate = true;
  }

  private lines(points: number[], color: string): THREE.LineSegments {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return new THREE.LineSegments(shape, new THREE.LineBasicMaterial({ color, fog: false }));
  }

  /** The grid for finding ways: green where a person can stand, red where not. */
  private cells(): THREE.InstancedMesh {
    const { nav } = this.game;
    const count = nav.cols * nav.rows;
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(CELL * 0.86, CELL * 0.86).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false, fog: false }),
      count,
    );
    const [walkable, restricted] = [new THREE.Color(COLORS.walkable), new THREE.Color(COLORS.restricted)];
    for (let cell = 0; cell < count; cell++) {
      const { x, z } = nav.centreOf(cell);
      mesh.setMatrixAt(cell, this.matrix.makeTranslation(x, 0.09, z));
      mesh.setColorAt(cell, nav.blocked(x, z) ? restricted : walkable);
    }
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Lets the C key show and hide the view. shown: from the start. */
export function installCollisionDebug(game: Game, shown: boolean): CollisionDebug {
  const view = new CollisionDebug(game);
  window.addEventListener('keydown', (e) => {
    if (e.code === KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) view.toggle();
  });
  game.onFrame(() => view.update());
  if (shown) view.show();
  return view;
}
