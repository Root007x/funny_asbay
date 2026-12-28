import { useRef } from 'react';
import { useGameFrame } from '../../hooks/useGame';
import { useLayoutReport } from '../../hooks/useLayoutReport';
import type { EventCardState } from '../../store/gameStore';

/** The task of the random event, its count and its time. */
export function EventCard({ event }: { event: EventCardState }) {
  const card = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useGameFrame(({ eventLeft }) => {
    if (bar.current) bar.current.style.transform = `scaleX(${eventLeft})`;
  });
  // The score sits above the card, so the whole corner counts as taken.
  useLayoutReport('eventCard', card, (e) => {
    const { right, bottom } = e.getBoundingClientRect();
    return [0, 0, right, bottom];
  });
  return (
    <div className={event.late ? 'event-card panel late' : 'event-card panel'} ref={card}>
      <header>
        <span>{event.title}</span>
        <b>{event.count}</b>
      </header>
      <p>{event.task}</p>
      <i className="time-bar">
        <span ref={bar} />
      </i>
    </div>
  );
}
