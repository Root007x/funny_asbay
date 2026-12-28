import { useRef } from 'react';
import { useGameFrame } from '../../hooks/useGame';

const FILL = { person: '#ffd23c', goal: '#35c4c9' } as const;

/** Points from the edge of the screen to somebody, or something, out of sight. */
export function GoalArrow({ target }: { target: keyof typeof FILL }) {
  const arrow = useRef<SVGSVGElement>(null);
  useGameFrame(({ arrowTransform }) => {
    if (arrow.current) arrow.current.style.transform = arrowTransform;
  });
  return (
    <svg className="goal-arrow" viewBox="-20 -20 40 40" aria-hidden="true" ref={arrow}>
      <path
        d="M17 0 L-4 -14 L-4 -6 L-15 -6 L-15 6 L-4 6 L-4 14 Z"
        fill={FILL[target]}
        stroke="#2a1626"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
