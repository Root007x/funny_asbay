import { useRef } from 'react';
import { useGame, useGameState } from '../../hooks/useGame';
import { useLayoutReport } from '../../hooks/useLayoutReport';
import { MuteButton } from '../common/MuteButton';
import { PaintedBand } from '../common/PaintedBand';

const KEYS = [
  ['WASD / তীর', 'দৌড়ান'],
  ['মাউস', 'এদিক ওদিক দেখুন'],
  ['বাম ক্লিক, F / J', 'ঝাড়ুর বাড়ি'],
  ['ডান ক্লিক ধরে রাখুন', 'ছক্কা মার'],
  ['Shift / Space', 'জোরে দৌড় / লাফ'],
  ['P / M', 'থামান / শব্দ'],
] as const;
const TAPS = [
  ['আঙুল টানুন', 'দৌড়ান'],
  ['আরেক আঙুল', 'এদিক ওদিক দেখুন'],
  ['ঝাড়ু বাটন', 'কাছে গিয়ে বাড়ি দিন'],
] as const;
/** What there is to do, in the order one comes upon it. */
const GOALS = [
  '🧹 ছাত্রলীগ-যুবলীগ তাড়ান, ২ বাড়িতেই কাত',
  '🔍 লুকানো বড় নেতা: ৩-৪ বাড়ি, ৩ গুণ পয়েন্ট',
  '💳 পরিবার দেখলে কাছে যান, ফ্যামিলি কার্ড দিন',
  '📢 মঞ্চের কাছে ভাষণ শুনুন, বর্ডারে আপাকে দেখুন',
] as const;

export function TitleScreen() {
  const game = useGame();
  const touch = useGameState((s) => s.touch);
  const loading = useGameState((s) => s.loading);
  const card = useRef<HTMLDivElement>(null);
  useLayoutReport('titleRight', card, (e) => e.getBoundingClientRect().right);

  return (
    <div className="menu title-menu">
      <div className="card panel" ref={card}>
        <PaintedBand />
        <h1>APA ASHBE!</h1>
        <p className="tagline">আপা আসবে!</p>
        <ul className="goals">
          {GOALS.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>
        <button type="button" className="go" aria-busy={loading} onClick={() => game.broadcast()}>
          {loading ? 'লোড হচ্ছে…' : 'খেলা শুরু করুন'}
        </button>
        <div className="row">
          <MuteButton />
        </div>
        <dl>
          {(touch ? TAPS : KEYS).map(([control, does]) => (
            <div key={control}>
              <dt>{control}</dt>
              <dd>{does}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
