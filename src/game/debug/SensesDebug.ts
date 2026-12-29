import * as THREE from 'three';
import type { NpcSenses, SenseEvent } from '../ai/NpcSenses';
import { disposeTree } from '../core/disposeTree';
import type { Game } from '../Game';
import type { StreetNpc } from '../population/StreetNpc';
import { NpcTags } from './NpcTags';

/** Shows or hides the view. Works only where installSensesDebug() was called. */
const KEY = 'KeyV';
/** Height above the feet at which everything on the ground is drawn. */
const LIFT = 0.12;
const ROUND = 48;

const COLORS = {
  /** The player is not in range and angle. */
  nothing: '#9aa5ff',
  /** In range and angle, with something in between. Also the ray that ends there. */
  blocked: '#ff8a1f',
  visible: '#2fd36b',
  close: '#ffffff',
} as const;

/** What happened, in words. */
function words({ id, type, distance, awareness, level, at }: SenseEvent): string {
  return `${at.toFixed(1)} s ${id}: ${type} at ${distance.toFixed(1)}, ${Math.round(awareness)}% ${level}`;
}

const status = ({ visible, close, inVision }: NpcSenses['now']) =>
  close ? 'close' : visible ? 'visible' : inVision ? 'blocked' : 'nothing';

/** What one person sees, drawn on the ground around them: the cone, straight ahead, the close range, and the last ray. */
class Vision {
  readonly group = new THREE.Group();
  /** One unit long, turned and stretched with the person. */
  private readonly ground = new THREE.Group();
  private readonly paint = new THREE.MeshBasicMaterial({
    ...{ transparent: true, opacity: 0.22, depthWrite: false, fog: false, side: THREE.DoubleSide },
  });
  private readonly edge = new THREE.LineBasicMaterial({ fog: false });
  private readonly cone: THREE.Mesh;
  private readonly rim: THREE.LineSegments;
  private readonly close: THREE.LineSegments;
  private readonly ray: THREE.LineSegments;
  private fov = -1;

  constructor() {
    this.cone = new THREE.Mesh(new THREE.BufferGeometry(), this.paint);
    this.rim = new THREE.LineSegments(new THREE.BufferGeometry(), this.edge);
    const ring = new THREE.EdgesGeometry(new THREE.CircleGeometry(1, ROUND).rotateX(-Math.PI / 2));
    this.close = new THREE.LineSegments(ring, new THREE.LineBasicMaterial({ color: COLORS.close, fog: false }));
    const line = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(6, 3));
    this.ray = new THREE.LineSegments(line, new THREE.LineBasicMaterial({ fog: false, depthTest: false }));
    this.ray.frustumCulled = false;
    this.ground.add(this.cone, this.rim, this.close);
    this.group.add(this.ground, this.ray);
  }

  follow({ character, brain }: StreetNpc): void {
    const { now, config, reach, eye, chest } = brain.context.senses;
    const { ground, cone, rim, close, ray, paint, edge } = this;
    if (config.fov !== this.fov) this.shape((this.fov = config.fov));
    ground.position.copy(character.root.position);
    ground.position.y += LIFT;
    ground.rotation.y = character.root.rotation.y;
    cone.scale.setScalar(reach);
    rim.scale.setScalar(reach);
    close.scale.setScalar(config.closeRange);
    const color = now.visible ? COLORS.visible : now.inVision ? COLORS.blocked : COLORS.nothing;
    paint.color.set(color);
    edge.color.set(color);
    ray.visible = now.ray;
    if (!now.ray) return;
    const { position } = ray.geometry.attributes;
    position.setXYZ(0, eye.x, eye.y, eye.z);
    position.setXYZ(1, chest.x, chest.y, chest.z);
    position.needsUpdate = true;
    (ray.material as THREE.LineBasicMaterial).color.set(color);
  }

  dispose(): void {
    this.group.removeFromParent();
    disposeTree(this.group);
  }

  /** Draws the cone anew, around +z: where people look. */
  private shape(fov: number): void {
    const angle = (fov * Math.PI) / 180;
    this.cone.geometry.dispose();
    this.cone.geometry = new THREE.CircleGeometry(1, ROUND, -Math.PI / 2 - angle / 2, angle).rotateX(-Math.PI / 2);
    const [x, z] = [Math.sin(angle / 2), Math.cos(angle / 2)];
    // Both sides, and an arrow straight ahead.
    const points = [0, 0, 0, x, 0, z, 0, 0, 0, -x, 0, z, 0, 0, 0, 0, 0, 1];
    points.push(0, 0, 1, 0.04, 0, 0.92, 0, 0, 1, -0.04, 0, 0.92);
    this.rim.geometry.dispose();
    this.rim.geometry = new THREE.BufferGeometry();
    this.rim.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  }
}

/**
 * Shows what everybody notices of the player: how far and wide they see, the last ray, how aware they are, and in the
 * console every event. It only reads, and nothing of it exists while it is hidden.
 */
export class SensesDebug {
  private stop: (() => void) | null = null;
  private readonly visions = new Map<StreetNpc, Vision>();
  private readonly tags: NpcTags;

  constructor(
    private readonly game: Game,
    container: HTMLElement,
  ) {
    // Above the lines of the other views.
    this.tags = new NpcTags(game, container, 'senses-tag', 1.45);
  }

  toggle(): void {
    if (this.stop) this.hide();
    else this.show();
  }

  show(): void {
    this.stop ??= this.game.population.onSense((e) => console.log(`[senses] ${words(e)}`));
    this.update();
  }

  hide(): void {
    this.stop?.();
    this.stop = null;
    this.tags.clear();
    for (const vision of this.visions.values()) vision.dispose();
    this.visions.clear();
  }

  /** Call it once a frame; it does nothing while hidden. */
  update(): void {
    if (!this.stop) return;
    const { visions, game } = this;
    const { npcs } = game.population;
    for (const [npc, vision] of visions) {
      if (npcs.includes(npc)) continue;
      vision.dispose();
      visions.delete(npc);
    }
    for (const npc of npcs) {
      let vision = visions.get(npc);
      if (!vision) {
        visions.set(npc, (vision = new Vision()));
        vision.group.name = `senses of ${npc.id}`;
        game.stage.scene.add(vision.group);
      }
      vision.follow(npc);
    }
    this.tags.update(({ id, brain }) => {
      const { awareness, level, now } = brain.context.senses;
      return `${id} ${Math.round(awareness)}% ${level} ${status(now)}`;
    });
  }
}

/** Lets the V key show and hide the view. shown: from the start. */
export function installSensesDebug(game: Game, container: HTMLElement, shown: boolean): SensesDebug {
  const view = new SensesDebug(game, container);
  window.addEventListener('keydown', (e) => {
    if (e.code === KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) view.toggle();
  });
  game.onFrame(() => view.update());
  if (shown) view.show();
  return view;
}
