import { useCallback } from 'react';
import { useGame } from '../../hooks/useGame';
import { BroomIcon } from './BroomIcon';

/** The phone controls: a stick that appears under the thumb, and a large broom button. */
export function TouchControls() {
  const game = useGame();
  const stick = useCallback(
    (element: HTMLDivElement | null) => {
      game.input.touch.attachStick(element);
    },
    [game],
  );
  return (
    <div className="touch-controls">
      <div className="stick" hidden ref={stick}>
        <span />
      </div>
      <button
        type="button"
        className="broom-button"
        tabIndex={-1}
        aria-label="Swing the broom"
        onPointerDown={(e) => {
          e.preventDefault();
          game.swingBroom();
        }}
      >
        <BroomIcon />
      </button>
    </div>
  );
}
