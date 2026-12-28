import { useGame } from '../../hooks/useGame';
import { MuteButton } from '../common/MuteButton';
import { PaintedBand } from '../common/PaintedBand';
import { VolumeSlider } from './VolumeSlider';

export function PauseMenu() {
  const game = useGame();
  return (
    <div className="menu pause-menu">
      <div className="card panel">
        <PaintedBand />
        <h2>Paused</h2>
        <button type="button" className="go" onClick={() => game.resume()}>
          Keep chasing
        </button>
        <div className="row">
          <button type="button" onClick={() => game.start()}>
            Restart score
          </button>
          <MuteButton />
        </div>
        <div className="levels">
          <VolumeSlider label="Music" volume="music_volume" />
          <VolumeSlider label="Effects" volume="effects_volume" />
          <VolumeSlider label="Voices" volume="voice_volume" />
        </div>
      </div>
    </div>
  );
}
