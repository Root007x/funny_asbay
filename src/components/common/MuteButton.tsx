import { useGame, useGameState } from '../../hooks/useGame';

export function MuteButton() {
  const game = useGame();
  const muted = useGameState((s) => s.muted);
  return (
    <button type="button" onClick={() => game.toggleMute()}>
      {muted ? 'Sound: off' : 'Sound: on'}
    </button>
  );
}
