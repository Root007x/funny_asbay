import type { GameContext } from '../core/context';
import type { GameScene } from './types';

/** The chase, held still behind the pause menu. */
export class PauseScene implements GameScene {
  constructor(
    private readonly game: GameContext,
    private readonly behind: GameScene,
  ) {}

  enter(): void {
    this.game.input.releaseAll();
  }

  update(): void {
    if (this.game.input.pressed('KeyP', 'Escape', 'Enter')) this.game.go('play');
  }

  aimCamera(alpha: number): void {
    this.behind.aimCamera(alpha);
  }
}
