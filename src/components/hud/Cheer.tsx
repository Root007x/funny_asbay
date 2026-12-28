import { useRef } from 'react';
import { useGameFrame } from '../../hooks/useGame';

/** A big word for a big combo. */
export function Cheer({ words }: { words: string }) {
  const box = useRef<HTMLDivElement>(null);
  useGameFrame(({ cheerScale }) => {
    if (box.current) box.current.style.scale = String(cheerScale);
  });
  return (
    <div className="cheer" ref={box}>
      {words}
    </div>
  );
}
