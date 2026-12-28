import * as THREE from 'three';
import { variedAppearance } from '../characters/npc/appearance';
import { NPC_DEFINITIONS, NPC_IDS } from '../characters/npc/definitions';
import { NPC_STATES } from '../characters/npc/NpcAnimation';
import type { NpcCharacter } from '../characters/npc/NpcCharacter';
import type { NpcId, NpcState } from '../characters/npc/types';
import { mulberry } from '../core/random';
import type { Game } from '../Game';

/** Shows the next state, or dresses the second row anew. Work only where installNpcTestArea() was called. */
const NEXT_KEY = 'KeyN';
const DRESS_KEY = 'KeyV';

/** In front of where the player starts, on the main street. Everybody looks at the player. */
export const TEST_AREA = { x: -21.4, z: -2.2, apart: 1.75, rows: 2 } as const;
/** Those in the second row stand in the gaps of the first. */
const SECOND_ROW: readonly NpcId[] = ['nervous', 'overconfident', 'lazy', 'dramatic', 'confused'];
/** A tab that was asleep must not make everybody jump. */
const LONGEST_STEP = 0.1;

interface Shown {
  npc: NpcCharacter;
  label: HTMLElement;
}

/**
 * A small group of street characters to look at: each of the six as designed, and behind them some of the same again
 * in other looks. They stand where they are put, run on the spot, stop nobody and cannot be tagged.
 */
export class NpcTestArea {
  readonly group = new THREE.Group();
  /** The state everybody shows. */
  state: NpcState = 'IDLE';

  private shown: Shown[] = [];
  private seed = 1;
  private closed = false;
  private readonly projected = new THREE.Vector3();

  constructor(
    private readonly game: Game,
    private readonly container: HTMLElement,
  ) {
    this.group.name = 'npc test area';
  }

  get npcs(): NpcCharacter[] {
    return this.shown.map(({ npc }) => npc);
  }

  /** Loads the models and puts everybody in their place. Whoever cannot be loaded is left out. */
  async open(): Promise<void> {
    const ready = await this.game.npcAssets.preload(NPC_IDS);
    if (this.closed) return;
    this.game.stage.scene.add(this.group);
    NPC_IDS.forEach((id, i) => ready.includes(id) && this.place(id, i, 0));
    this.dress();
    this.update(0);
  }

  /** Gives the second row other looks. */
  dress(): void {
    const { npcAssets } = this.game;
    this.shown = this.shown.filter(({ npc, label }) => {
      if (npc.root.userData.row !== 1) return true;
      npcAssets.release(npc);
      label.remove();
      return false;
    });
    SECOND_ROW.forEach((id, i) => npcAssets.state(id) === 'ready' && this.place(id, i + 0.5, 1));
  }

  show(state: NpcState): void {
    this.state = state;
    for (const { npc } of this.shown) npc.enter(state);
  }

  next(): void {
    this.show(NPC_STATES[(NPC_STATES.indexOf(this.state) + 1) % NPC_STATES.length]);
  }

  update(dt: number): void {
    const { camera } = this.game.stage;
    for (const { npc, label } of this.shown) {
      npc.update(dt);
      const { x, y, z } = npc.root.position;
      const p = this.projected.set(x, y + npc.height + 0.45, z).project(camera);
      label.hidden = p.z > 1 || npc.root.userData.row === 1;
      label.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
      label.style.top = `${(0.5 - p.y * 0.5) * innerHeight}px`;
    }
  }

  close(): void {
    this.closed = true;
    for (const { npc, label } of this.shown) {
      this.game.npcAssets.release(npc);
      label.remove();
    }
    this.shown = [];
    this.group.removeFromParent();
  }

  private place(id: NpcId, column: number, row: 0 | 1): void {
    const { npcAssets, street } = this.game;
    const looks = row ? variedAppearance(NPC_DEFINITIONS[id], mulberry(this.seed++)) : undefined;
    const npc = npcAssets.create(id, looks);
    const x = TEST_AREA.x + (column - (NPC_IDS.length - 1) / 2) * TEST_AREA.apart;
    const z = TEST_AREA.z - row * TEST_AREA.apart;
    npc.root.position.set(x, street.collision.floorAt(x, z), z);
    npc.root.userData.row = row;
    npc.enter(this.state, 0);
    // Not everybody in step.
    npc.update(this.shown.length * 0.37);
    this.group.add(npc.root);
    const label = document.createElement('div');
    label.className = 'figure-name npc-name panel';
    label.textContent = npc.definition.displayName;
    this.container.append(label);
    this.shown.push({ npc, label });
  }
}

/** Opens the test area. With ?manual=1 whoever drives the game calls update(), too. */
export function installNpcTestArea(game: Game, container: HTMLElement): NpcTestArea {
  const area = new NpcTestArea(game, container);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === NEXT_KEY) area.next();
    if (e.code === DRESS_KEY) area.dress();
  });
  let last = performance.now();
  game.onFrame(() => {
    const now = performance.now();
    const dt = Math.min(LONGEST_STEP, (now - last) / 1000);
    last = now;
    area.update(game.options.manual || game.sceneName === 'pause' ? 0 : dt);
  });
  if (window.game) window.game.npcs = area;
  void area.open();
  return area;
}
