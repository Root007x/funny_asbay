import * as THREE from 'three';
import { disposeTree } from '../core/disposeTree';
import type { Game } from '../Game';
import type { StreetNpc } from '../population/StreetNpc';
import type { CoverObject, HidingPlace } from '../world/cover/CoverRegistry';
import { drawLine, line, mark, put } from './drawing';
import { NpcTags } from './NpcTags';

/** Shows or hides the view. Works only where installHidingDebug() was called. */
const KEY = 'KeyK';
const LIFT = 0.16;
/** The most corners of a way that are drawn. */
const CORNERS = 24;
/** Places that were weighed in the last search and are drawn. */
const WEIGHED = 6;

const COLORS = {
  cover: '#35c4ff',
  free: '#2fd36b',
  taken: '#ff3b30',
  /** Nobody has it, but there are enough people behind that cover. */
  full: '#8a8f98',
  way: '#ffd23c',
  target: '#ff4fa3',
  weighed: '#c58bff',
  seen: '#ff3b30',
  unseen: '#2fd36b',
} as const;

/** Everything one can hide behind, and every place with who may have it. Built anew only when a cover comes or goes. */
class CoverMap {
  readonly group = new THREE.Group();
  private readonly places: HidingPlace[];
  private readonly dots: THREE.InstancedMesh;
  private readonly paint = new THREE.Color();

  constructor(covers: readonly CoverObject[]) {
    this.group.name = 'hiding places';
    const outlines = line(covers.length * 8, COLORS.cover, true);
    const { position } = outlines.geometry.attributes;
    covers.forEach(({ outline: { x, z, hw, hd, ux, uz } }, i) => {
      const corner = (k: number) => {
        const [a, b] = [k % 4 === 0 || k % 4 === 3 ? hw : -hw, k % 4 < 2 ? hd : -hd];
        return [x + a * ux - b * uz, z + a * uz + b * ux] as const;
      };
      for (let k = 0; k < 4; k++)
        [corner(k), corner(k + 1)].forEach(([cx, cz], end) => position.setXYZ(i * 8 + k * 2 + end, cx, LIFT, cz));
    });
    this.places = covers.flatMap((cover) => cover.places);
    const paint = new THREE.MeshBasicMaterial({ fog: false, depthTest: false });
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 12).rotateX(-Math.PI / 2), paint, this.places.length); // prettier-ignore
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 5;
    const at = new THREE.Matrix4();
    this.places.forEach(({ x, y, z }, i) => this.dots.setMatrixAt(i, at.makeTranslation(x, y + LIFT, z)));
    this.group.add(outlines, this.dots);
  }

  update({ covers }: Game): void {
    this.places.forEach((place, i) => {
      const color = covers.userOf(place) !== null ? COLORS.taken : covers.free(place) ? COLORS.free : COLORS.full;
      this.dots.setColorAt(i, this.paint.set(color));
    });
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.dots.dispose();
    disposeTree(this.group);
  }
}

/** How one person hides: the place and the way there, what else was weighed, and the line to the player. */
class Hider {
  readonly group = new THREE.Group();
  private readonly way = line(CORNERS + 2, COLORS.way);
  private readonly target = mark(0.5, COLORS.target);
  private readonly sight = line(2, COLORS.seen);
  private readonly weighed = Array.from({ length: WEIGHED }, () => mark(0.34, COLORS.weighed));

  constructor() {
    this.group.add(this.way, this.target, this.sight, ...this.weighed);
  }

  follow({ brain, character }: StreetNpc, { player }: Game): void {
    const { hideout, escape, senses } = brain.context;
    const { position: at } = character.root;
    const y = at.y + LIFT;
    const { place, status, considered } = hideout;
    const { plan, waypoint } = escape;
    put(this.target, y, place);
    this.way.visible = place !== null && hideout.onTheWay;
    if (place) {
      const corners = plan ? plan.way.slice(plan.way.indexOf(waypoint ?? plan.to), CORNERS) : [];
      drawLine(this.way, y, [at, ...corners, place]);
    }
    this.weighed.forEach((ring, i) => put(ring, y, status === 'none' ? null : (considered[i]?.place ?? null)));
    this.sight.visible = status === 'hidden' && player.onStreet;
    if (!this.sight.visible) return;
    this.sight.material.color.set(senses.now.visible ? COLORS.seen : COLORS.unseen);
    drawLine(this.sight, at.y + (hideout.posture?.heights[0] ?? 1), [at, player]);
  }

  dispose(): void {
    this.group.removeFromParent();
    disposeTree(this.group);
  }
}

/**
 * Shows everything one can hide behind with its places: green free, red taken, grey free behind a full cover. For
 * whoever hides: the place, the way there, what else was weighed, and the line to the player, red while they are seen.
 * It only reads, and nothing of it exists while it is hidden.
 */
export class HidingDebug {
  private shown = false;
  private map: CoverMap | null = null;
  private version = -1;
  private readonly hiders = new Map<StreetNpc, Hider>();
  private readonly tags: NpcTags;

  constructor(
    private readonly game: Game,
    container: HTMLElement,
  ) {
    // Above the words about how they carry themselves.
    this.tags = new NpcTags(game, container, 'hiding-tag', 2.95);
  }

  toggle(): void {
    if (this.shown) this.hide();
    else this.show();
  }

  show(): void {
    this.shown = true;
    this.update();
  }

  hide(): void {
    this.shown = false;
    this.version = -1;
    this.tags.clear();
    this.map?.dispose();
    this.map = null;
    for (const hider of this.hiders.values()) hider.dispose();
    this.hiders.clear();
  }

  /** Call it once a frame; it does nothing while hidden. */
  update(): void {
    if (!this.shown) return;
    const { game, hiders } = this;
    const { covers, stage, population } = game;
    if (this.version !== covers.version) {
      this.version = covers.version;
      this.map?.dispose();
      this.map = new CoverMap(covers.all);
      stage.scene.add(this.map.group);
    }
    this.map?.update(game);
    const { npcs } = population;
    for (const [npc, hider] of hiders) {
      if (npcs.includes(npc)) continue;
      hider.dispose();
      hiders.delete(npc);
    }
    for (const npc of npcs) {
      let hider = hiders.get(npc);
      if (!hider) {
        hiders.set(npc, (hider = new Hider()));
        hider.group.name = `hiding of ${npc.id}`;
        stage.scene.add(hider.group);
      }
      hider.follow(npc, game);
    }
    this.tags.update(({ id, brain }) => {
      const { status, place, peek, exposed, considered, entrance } = brain.context.hideout;
      if (status === 'none') return `${id} not hiding`;
      const value = considered.find((c) => c.place === place)?.value;
      return [
        ...[id, status, place?.id ?? 'in the open', value !== undefined && `score ${value.toFixed(2)}`],
        ...[entrance ?? peek, exposed > 0 && `seen ${exposed.toFixed(1)}s`],
      ]
        .filter(Boolean)
        .join(' ');
    });
  }
}

/** Lets the K key show and hide the view. shown: from the start. */
export function installHidingDebug(game: Game, container: HTMLElement, shown: boolean): HidingDebug {
  const view = new HidingDebug(game, container);
  window.addEventListener('keydown', (e) => {
    if (e.code === KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) view.toggle();
  });
  game.onFrame(() => view.update());
  if (shown) view.show();
  return view;
}
