import * as THREE from 'three';
import type { Game } from '../Game';
import type { StreetNpc } from '../population/StreetNpc';

/** A line of words over the head of everybody in the population. */
export class NpcTags {
  private readonly tags = new Map<StreetNpc, HTMLElement>();
  private readonly projected = new THREE.Vector3();

  constructor(
    private readonly game: Game,
    private readonly container: HTMLElement,
    private readonly className: string,
    /** Units above the head. */
    private readonly above: number,
  ) {}

  /** Call it once a frame. */
  update(words: (npc: StreetNpc) => string): void {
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
        tag.className = `figure-name npc-name panel ${this.className}`;
        this.container.append(tag);
        this.tags.set(npc, tag);
      }
      const text = words(npc);
      if (tag.textContent !== text) tag.textContent = text;
      const { x, y, z } = npc.character.root.position;
      const p = this.projected.set(x, y + npc.character.height + this.above, z).project(stage.camera);
      tag.hidden = p.z > 1;
      tag.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
      tag.style.top = `${(0.5 - p.y * 0.5) * innerHeight}px`;
    }
  }

  clear(): void {
    for (const tag of this.tags.values()) tag.remove();
    this.tags.clear();
  }
}
