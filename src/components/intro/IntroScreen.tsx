import { useGame } from '../../hooks/useGame';

/** The frame of the television clip that opens the game. The channel is made up. */
export function IntroScreen() {
  const game = useGame();
  return (
    <div className="intro">
      <div className="tv-mark">
        <b>গুজব টিভি ২৪</b>
        <span>● সরাসরি</span>
      </div>
      <p className="tv-banner">
        <strong>ব্রেকিং: আপা আসছেন!</strong>
        <small>কাল্পনিক ব্যঙ্গচিত্র</small>
      </p>
      <button type="button" className="tv-skip" onClick={() => game.start()}>
        সরাসরি খেলুন ▶
      </button>
    </div>
  );
}
