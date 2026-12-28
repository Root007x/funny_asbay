import { useRef } from 'react';
import { useGame, useGameState } from '../../hooks/useGame';
import { useLayoutReport } from '../../hooks/useLayoutReport';
import { MuteButton } from '../common/MuteButton';
import { PaintedBand } from '../common/PaintedBand';

const KEYS = [
  ['WASD / Arrows', 'Run'],
  ['Mouse', 'Look around'],
  ['Left click, F or J', 'Light attack'],
  ['Hold right click', 'Charge, let go to bat'],
  ['Shift', 'Sprint'],
  ['Space', 'Jump'],
  ['P or Esc', 'Pause'],
  ['M', 'Sound on or off'],
] as const;
const TAPS = [
  ['Drag', 'Run'],
  ['Second finger', 'Look around'],
  ['Broom button', 'Swing when you are near'],
] as const;

export function TitleScreen() {
  const game = useGame();
  const touch = useGameState((s) => s.touch);
  const loading = useGameState((s) => s.loading);
  const card = useRef<HTMLDivElement>(null);
  useLayoutReport('titleRight', card, (e) => e.getBoundingClientRect().right);

  return (
    <div className="menu title-menu">
      <div className="card panel" ref={card}>
        <PaintedBand />
        <h1>APA ASHBE!</h1>
        <p className="tagline">আপা আসবে!</p>
        <button type="button" className="go" aria-busy={loading} onClick={() => game.start()}>
          {loading ? 'Loading…' : 'Start Game'}
        </button>
        <div className="row">
          <MuteButton />
        </div>
        <dl>
          {(touch ? TAPS : KEYS).map(([control, does]) => (
            <div key={control}>
              <dt>{control}</dt>
              <dd>{does}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
