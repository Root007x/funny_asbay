import type { Tune } from '../../config/tuning';

export type RewardTuning = Pick<
  Tune,
  'event_points' | 'event_quick_points' | 'event_streak_points' | 'event_streak_max' | 'event_try_points'
>;

export interface Reward {
  total: number;
  base: number;
  /** More for time left. */
  quick: number;
  /** More for events won in a row. */
  streak: number;
}

/** Works out what an event pays, and keeps the streak. */
export class EventRewardManager {
  private streak = 0;

  constructor(private readonly tune: RewardTuning) {}

  reset(): void {
    this.streak = 0;
  }

  /** leftShare: the part of the time still left, 0 to 1. */
  award(won: boolean, leftShare: number): Reward {
    const { tune } = this;
    if (!won) {
      this.streak = 0;
      return { total: tune.event_try_points, base: tune.event_try_points, quick: 0, streak: 0 };
    }
    const base = tune.event_points;
    const quick = Math.round((tune.event_quick_points * Math.min(1, Math.max(0, leftShare))) / 5) * 5;
    const streak = tune.event_streak_points * Math.min(this.streak, tune.event_streak_max);
    this.streak++;
    return { total: base + quick + streak, base, quick, streak };
  }
}
