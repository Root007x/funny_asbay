import { createContext, use, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { Game } from '../game/Game';
import type { FrameValues, GameSnapshot } from '../store/gameStore';

export const GameContext = createContext<Game | null>(null);

export function useGame(): Game {
  const game = use(GameContext);
  if (!game) throw new Error('useGame needs a GameContext around it.');
  return game;
}

/** Reads one part of the game's snapshot; the component renders again only when that part changes. */
export function useGameState<T>(select: (snapshot: GameSnapshot) => T): T {
  const { store } = useGame();
  return useSyncExternalStore(store.subscribe, () => select(store.get()));
}

/** Runs after every drawn frame, for values that move too often to render. */
export function useGameFrame(onFrame: (values: FrameValues) => void): void {
  const game = useGame();
  const latest = useRef(onFrame);
  useEffect(() => {
    latest.current = onFrame;
  });
  useLayoutEffect(() => game.onFrame((values) => latest.current(values)), [game]);
}
