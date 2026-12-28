import { SoundSystem } from '../audio/SoundSystem';
import type { Game } from '../Game';
import type { NpcTestArea } from './NpcTestArea';

/** What a test can read and drive, on window.game. Installed only with ?manual=1 or ?debug=1. */
export interface DebugHandle {
  readonly game: Game;
  readonly SoundSystem: typeof SoundSystem;
  /** Only with ?npcs=1, and a moment after the start. */
  npcs?: NpcTestArea;
  press(code: string): void;
  hold(code: string, on: boolean): void;
  /** Takes n steps and, unless draw is false, draws the result. */
  step(n?: number, draw?: boolean, alpha?: number): void;
}

declare global {
  interface Window {
    game?: DebugHandle;
  }
}

export function installDebugHandle(game: Game): void {
  window.game = {
    game,
    SoundSystem,
    press: (code) => game.input.keyboard.press(code),
    hold: (code, on) => game.input.keyboard.hold(code, on),
    step(n = 1, draw = true, alpha = 1) {
      for (let i = 0; i < n; i++) game.step();
      if (draw) game.draw(alpha);
    },
  };
}
