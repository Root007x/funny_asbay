import { useRef } from 'react';
import { useGameFrame } from '../../hooks/useGame';

/** The multiplier and the time left to keep it. */
export function ComboMeter({ combo }: { combo: number }) {
  const bar = useRef<HTMLSpanElement>(null);
  useGameFrame(({ comboLeft }) => {
    if (bar.current) bar.current.style.transform = `scaleX(${comboLeft})`;
  });
  return (
    <div className="combo panel">
      <b>Combo x{combo}</b>
      <i className="time-bar">
        <span ref={bar} />
      </i>
    </div>
  );
}
