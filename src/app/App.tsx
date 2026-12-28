import { Hud } from '../components/hud/Hud';
import { PauseMenu } from '../components/pause/PauseMenu';
import { TitleScreen } from '../components/title/TitleScreen';
import { TouchControls } from '../components/touch/TouchControls';
import { useGameState } from '../hooks/useGame';

/** The interface over the game: which screens show in which scene. */
export function App() {
  const scene = useGameState((s) => s.scene);
  const touch = useGameState((s) => s.touch);
  return (
    <div className={touch ? 'interface touch' : 'interface'}>
      {(scene === 'play' || scene === 'pause') && <Hud />}
      {scene === 'play' && touch && <TouchControls />}
      {scene === 'title' && <TitleScreen />}
      {scene === 'pause' && <PauseMenu />}
    </div>
  );
}
