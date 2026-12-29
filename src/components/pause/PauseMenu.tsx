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
        <h2>খেলা থামানো</h2>
        <button type="button" className="go" onClick={() => game.resume()}>
          আবার দৌড়ান
        </button>
        <div className="row">
          <button type="button" onClick={() => game.broadcast()}>
            নতুন করে শুরু
          </button>
          <MuteButton />
        </div>
        <div className="levels">
          <VolumeSlider label="বাজনা" volume="music_volume" />
          <VolumeSlider label="আওয়াজ" volume="effects_volume" />
          <VolumeSlider label="কথা" volume="voice_volume" />
        </div>
      </div>
    </div>
  );
}
