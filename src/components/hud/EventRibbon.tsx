import { useRef } from 'react';
import { useGameFrame } from '../../hooks/useGame';
import { useLayoutReport } from '../../hooks/useLayoutReport';
import type { RibbonState } from '../../store/gameStore';

/** Announces a random event, and later what it paid. */
export function EventRibbon({ ribbon }: { ribbon: RibbonState }) {
  const box = useRef<HTMLDivElement>(null);
  useGameFrame(({ ribbonScale }) => {
    if (box.current) box.current.style.scale = String(ribbonScale);
  });
  // The offsets ignore the growing, so the box is right from the first frame.
  useLayoutReport('ribbon', box, (e) => [
    e.offsetLeft - e.offsetWidth / 2,
    e.offsetTop - e.offsetHeight / 2,
    e.offsetWidth,
    e.offsetHeight,
  ]);
  return (
    <div className={`ribbon panel ${ribbon.tone}`} ref={box}>
      <small>{ribbon.top}</small>
      <b>{ribbon.name}</b>
      <span>{ribbon.detail}</span>
    </div>
  );
}
