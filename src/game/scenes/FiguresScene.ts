import * as THREE from 'three';
import { CAST, CHARACTER_KINDS } from '../characters/cast';
import type { GameContext } from '../core/context';
import { SHOW_LENS } from '../core/Stage';
import type { Npc } from '../npc/types';
import type { GameScene } from './types';

/** ?scene=figures: the whole cast in a row with their names, for looking at the models. */
export class FiguresScene implements GameScene {
  private labels: { npc: Npc; element: HTMLElement }[] = [];
  private readonly projected = new THREE.Vector3();

  constructor(
    private readonly game: GameContext,
    private readonly container: HTMLElement,
  ) {}

  enter(): void {
    const { game } = this;
    game.reset();
    game.clearStreet();
    for (const { element } of this.labels) element.remove();
    this.labels = CHARACTER_KINDS.map((kind, i) => {
      const npc = game.crowd.add(kind, { x: -24.05 + i * 2.35, z: 1 }, { yaw: 0.25 });
      const isPlayer = kind === 'player';
      npc.body.play(isPlayer ? 'idle' : 'shock', 0, !isPlayer);
      npc.body.mood(isPlayer ? 'happy' : 'scared');
      const element = document.createElement('div');
      element.className = 'figure-name panel';
      element.textContent = CAST[kind].name;
      this.container.append(element);
      return { npc, element };
    });
    game.player.enter({ x: -13.2, z: -40 }, 0);
    game.player.person.root.visible = false;
  }

  update(dt: number): void {
    this.game.run.t += dt;
    for (const n of this.game.crowd.npcs) n.body.update(dt);
  }

  aimCamera(): void {
    const { camera, sun } = this.game.stage;
    this.game.stage.setLens(SHOW_LENS.fov, SHOW_LENS.near);
    camera.position.set(-17, 3.1, 14.6);
    camera.lookAt(-17, 1.5, 0);
    sun.target.position.set(-17, 0, 0);
  }

  drawExtras(): void {
    for (const { npc, element } of this.labels) {
      const p = this.projected.set(npc.x, -0.35, npc.z).project(this.game.stage.camera);
      element.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
      element.style.top = `${(0.5 - p.y * 0.5) * innerHeight}px`;
    }
  }
}
