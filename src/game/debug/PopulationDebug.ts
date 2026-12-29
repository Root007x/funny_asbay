import * as THREE from 'three';
import { disposeTree } from '../core/disposeTree';
import type { Game } from '../Game';
import type { PopulationEvent } from '../population/NpcPopulation';
import type { StreetNpc } from '../population/StreetNpc';
import { CELL } from '../world/NavGrid';
import type { SpawnZone } from '../world/spawnZones';

/** Shows or hides the view. Works only where installPopulationDebug() was called. */
const KEY = 'KeyZ';
/** Events kept on the panel. */
const KEPT = 5;
/** Seconds between two looks at the numbers. */
const EVERY = 0.25;

/** What happened, in words. */
function words(e: PopulationEvent): string {
  if (e.type === 'spawn') return `spawn ${e.id} ${e.kind} in ${e.zone} (${e.x.toFixed(1)}, ${e.z.toFixed(1)})`;
  if (e.type === 'despawn') return `despawn ${e.id}: ${e.reason}`;
  const misses = Object.entries<number>({ ...e.misses }).filter(([, count]) => count);
  return `failed: ${e.reason} ${misses.map(([why, count]) => `${why} ${count}`).join(', ')}`.trim();
}

/** A colour of its own for each zone. */
const colorOf = (index: number, count: number) => new THREE.Color().setHSL(index / count, 0.9, 0.55);

/**
 * Shows the population at work: the zones with their free squares, a tag over everybody, the numbers, and what happened
 * last, which also goes to the console. It only reads, and nothing of it exists while it is hidden.
 */
export class PopulationDebug {
  private group: THREE.Group | null = null;
  private panel: HTMLElement | null = null;
  private stop: (() => void) | null = null;
  private last: string[] = [];
  private nextLook = 0;
  private readonly tags = new Map<StreetNpc, HTMLElement>();
  private readonly projected = new THREE.Vector3();

  constructor(
    private readonly game: Game,
    private readonly container: HTMLElement,
  ) {}

  toggle(): void {
    if (this.group) this.hide();
    else this.show();
  }

  show(): void {
    if (this.group) return;
    const { population, stage } = this.game;
    const group = (this.group = new THREE.Group());
    group.name = 'population debug';
    const { squares } = population.places;
    squares.forEach(({ zone }, i) => group.add(this.frame(zone, colorOf(i, squares.length))));
    group.add(this.squares());
    stage.scene.add(group);

    this.panel = document.createElement('pre');
    this.panel.className = 'population-panel panel';
    this.container.append(this.panel);
    this.stop = population.on((e) => {
      const text = words(e);
      console.log(`[population] ${text}`);
      this.last = [text, ...this.last].slice(0, KEPT);
      this.nextLook = 0;
    });
    this.nextLook = 0;
    this.update();
  }

  hide(): void {
    if (!this.group) return;
    this.stop?.();
    this.group.removeFromParent();
    disposeTree(this.group);
    this.panel?.remove();
    for (const tag of this.tags.values()) tag.remove();
    this.tags.clear();
    this.group = this.panel = this.stop = null;
  }

  /** Call it once a frame; it does nothing while hidden. */
  update(): void {
    if (!this.group) return;
    this.moveTags();
    const now = performance.now() / 1000;
    if (now < this.nextLook) return;
    this.nextLook = now + EVERY;
    this.write();
  }

  private write(): void {
    const { active, maximum, spawned, despawned, failed, zones, variants } = this.game.population.stats();
    const list = (counts: ReadonlyMap<string, number>) => [...counts].map(([name, n]) => `${name} ${n}`).join(' | ');
    this.panel!.textContent = [
      `NPCs ${active} / ${maximum}`,
      `came ${spawned}, went ${despawned}, failed ${failed}`,
      `zones: ${list(zones)}`,
      `characters: ${list(variants)}`,
      ...this.last,
    ].join('\n');
  }

  private moveTags(): void {
    const { population, stage } = this.game;
    const { npcs } = population;
    for (const [npc, tag] of this.tags) {
      if (npcs.includes(npc)) continue;
      tag.remove();
      this.tags.delete(npc);
    }
    for (const npc of npcs) {
      let tag = this.tags.get(npc);
      if (!tag) {
        tag = document.createElement('div');
        tag.className = 'figure-name npc-name population-tag panel';
        tag.textContent = npc.id;
        this.container.append(tag);
        this.tags.set(npc, tag);
      }
      const { x, y, z } = npc.character.root.position;
      const p = this.projected.set(x, y + npc.character.height + 0.45, z).project(stage.camera);
      tag.hidden = p.z > 1;
      tag.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
      tag.style.top = `${(0.5 - p.y * 0.5) * innerHeight}px`;
    }
  }

  private frame({ x0, x1, z0, z1 }: SpawnZone, color: THREE.Color): THREE.LineSegments {
    const box = new THREE.BoxGeometry(x1 - x0, 0.6, z1 - z0).translate((x0 + x1) / 2, 0.35, (z0 + z1) / 2);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color, fog: false }));
  }

  private squares(): THREE.InstancedMesh {
    const zones = this.game.population.places.squares;
    const { collision } = this.game.street;
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(CELL * 0.7, CELL * 0.7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, fog: false }),
      zones.reduce((sum, { squares }) => sum + squares.length, 0),
    );
    const matrix = new THREE.Matrix4();
    let i = 0;
    zones.forEach(({ squares }, k) => {
      const color = colorOf(k, zones.length);
      for (const { x, z } of squares) {
        mesh.setMatrixAt(i, matrix.makeTranslation(x, collision.floorAt(x, z) + 0.06, z));
        mesh.setColorAt(i++, color);
      }
    });
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Lets the Z key show and hide the view. shown: from the start. */
export function installPopulationDebug(game: Game, container: HTMLElement, shown: boolean): PopulationDebug {
  const view = new PopulationDebug(game, container);
  window.addEventListener('keydown', (e) => {
    if (e.code === KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) view.toggle();
  });
  game.onFrame(() => view.update());
  if (shown) view.show();
  return view;
}
