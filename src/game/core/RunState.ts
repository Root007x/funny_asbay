import type { CharacterKind } from '../characters/cast';
import type { Reaction } from '../characters/clips';
import type { Reward } from '../events/engine/EventRewardManager';

/** Everything one run of the endless chase counts. A restart makes a new one. */
export interface RunState {
  /** Seconds played. */
  t: number;
  score: number;
  best: number;
  tags: number;
  combo: number;
  bestCombo: number;
  /** Seconds left to keep the combo. */
  comboT: number;
  eventsWon: number;
  /** Late characters whose arrival has been announced. */
  met: Set<CharacterKind>;
  lastReaction: Reaction | null;
}

export const newRun = (best: number): RunState => ({
  t: 0,
  score: 0,
  best,
  tags: 0,
  combo: 0,
  bestCombo: 0,
  comboT: 0,
  eventsWon: 0,
  met: new Set(),
  lastReaction: null,
});

/** Short-lived reactions of the screen: shakes, stillness on a hit and passing words. */
export class Feedback {
  shake = 0;
  /** Seconds of stillness left after a hit. */
  freeze = 0;
  cheerWords = '';
  cheerT = 0;
  newsWords = '';
  newsT = 0;
  /** What the last event paid. */
  reward: (Reward & { won: boolean }) | null = null;

  cheer(words: string): void {
    this.cheerWords = words;
    this.cheerT = CHEER_SECONDS;
  }

  news(words: string, seconds: number): void {
    this.newsWords = words;
    this.newsT = seconds;
  }

  step(dt: number): void {
    this.shake = Math.max(0, this.shake - dt);
    this.cheerT -= dt;
    this.newsT -= dt;
  }

  clearWords(): void {
    this.cheerT = this.newsT = 0;
  }

  clear(): void {
    this.clearWords();
    this.shake = this.freeze = 0;
  }
}

export const CHEER_SECONDS = 1.2;
