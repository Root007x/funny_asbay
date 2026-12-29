import { useGameState } from '../../hooks/useGame';

export function ScoreBoard() {
  const score = useGameState((s) => s.score);
  const tags = useGameState((s) => s.tags);
  const best = useGameState((s) => s.best);
  return (
    <div className="score-board">
      <Stat label="স্কোর" value={score} />
      <Stat label="ধরা" value={tags} />
      <Stat label="সেরা" value={best} className="best" />
    </div>
  );
}

function Stat({ label, value, className = '' }: { label: string; value: number; className?: string }) {
  return (
    <div className={`stat panel ${className}`}>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}
