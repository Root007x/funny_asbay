import { useGame, useGameState } from '../../hooks/useGame';
import { Cheer } from './Cheer';
import { ComboMeter } from './ComboMeter';
import { EventCard } from './EventCard';
import { EventRibbon } from './EventRibbon';
import { GoalArrow } from './GoalArrow';
import { ScoreBoard } from './ScoreBoard';

/** Everything shown during the chase. */
export function Hud() {
  const game = useGame();
  const cheer = useGameState((s) => s.cheer);
  const hint = useGameState((s) => s.hint);
  const wanted = useGameState((s) => s.wanted);
  const news = useGameState((s) => s.news);
  const combo = useGameState((s) => s.combo);
  const event = useGameState((s) => s.event);
  const ribbon = useGameState((s) => s.ribbon);
  const arrow = useGameState((s) => s.arrow);
  return (
    <div className={['hud', event && 'has-event', ribbon && 'has-ribbon'].filter(Boolean).join(' ')}>
      <ScoreBoard />
      {combo > 0 && <ComboMeter combo={combo} />}
      <button type="button" className="pause-button" tabIndex={-1} aria-label="Pause" onClick={() => game.pause()}>
        <span />
        <span />
      </button>
      {event && <EventCard event={event} />}
      {ribbon && <EventRibbon ribbon={ribbon} />}
      {cheer && <Cheer words={cheer} />}
      {wanted && <div className="wanted panel">{wanted}</div>}
      {hint && <div className="hint panel">{hint}</div>}
      {news && <div className="news panel">{news}</div>}
      {arrow && <GoalArrow target={arrow} />}
    </div>
  );
}
