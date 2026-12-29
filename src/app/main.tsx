import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { readLaunchOptions } from '../game/core/launchOptions';
import { installDebugHandle } from '../game/debug/debugHandle';
import { Game } from '../game/Game';
import { GameContext } from '../hooks/useGame';
import '../styles/index.css';
import { App } from './App';
import { Unsupported } from './Unsupported';

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`index.html has no #${id}.`);
  return found;
}

/** The game is made once, outside React, so rendering can never restart it. */
function createGame(): Game | null {
  const options = readLaunchOptions(location.search);
  try {
    const game = new Game({ stage: element('stage'), bubbles: element('bubbles') }, options);
    if (options.manual || options.debug) installDebugHandle(game);
    // Fetched only when it is asked for: players never load it.
    if (options.collision || options.debug)
      void import('../game/debug/CollisionDebug').then((m) => m.installCollisionDebug(game, options.collision));
    if (options.spawns || options.debug)
      void import('../game/debug/PopulationDebug').then((m) =>
        m.installPopulationDebug(game, element('bubbles'), options.spawns),
      );
    if (options.ai || options.debug)
      void import('../game/debug/AiDebug').then((m) => m.installAiDebug(game, element('bubbles'), options.ai));
    if (options.senses || options.debug)
      void import('../game/debug/SensesDebug').then((m) =>
        m.installSensesDebug(game, element('bubbles'), options.senses),
      );
    if (options.moves || options.debug)
      void import('../game/debug/MovementDebug').then((m) =>
        m.installMovementDebug(game, element('bubbles'), options.moves),
      );
    if (options.manners || options.debug)
      void import('../game/debug/PersonalityDebug').then((m) =>
        m.installPersonalityDebug(game, element('bubbles'), options.manners),
      );
    if (options.hiding || options.debug)
      void import('../game/debug/HidingDebug').then((m) =>
        m.installHidingDebug(game, element('bubbles'), options.hiding),
      );
    if (options.npcs)
      void import('../game/debug/NpcTestArea').then((m) => m.installNpcTestArea(game, element('bubbles')));
    return game;
  } catch (error) {
    console.error('The game could not start.', error);
    return null;
  }
}

const game = createGame();
const root = createRoot(element('root'));
root.render(
  <StrictMode>
    {game ? (
      <GameContext value={game}>
        <App />
      </GameContext>
    ) : (
      <Unsupported />
    )}
  </StrictMode>,
);

import.meta.hot?.dispose(() => {
  root.unmount();
  game?.dispose();
});
