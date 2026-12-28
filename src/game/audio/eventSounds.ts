import type { EventId } from '../events/types';
import type { Synth } from './SoundSystem';

/** One opening sound for each random event. */
export const EVENT_OPENINGS: Record<EventId, (s: Synth) => void> = {
  returnDate(s) {
    for (let i = 0; i < 9; i++) s.note('effects', 'square', 500 + i * 70, 460 + i * 70, 0.035, 0.12, s.now(i * 0.06));
    s.motif('triangle', 0.3, [
      [1047, 0.58, 0.16],
      [1319, 0.7, 0.3],
    ]);
  },
  gate(s) {
    s.motif('sawtooth', 0.12, [
      [[95, 210], 0, 0.7],
      [[210, 90], 0.72, 0.5],
    ]);
    s.note('effects', 'square', 70, 45, 0.2, 0.3, s.now(1.2));
  },
  press(s) {
    for (let i = 0; i < 6; i++) s.hiss('effects', 5200, 2600, 0.05, 0.5, s.now(i * 0.13 + (i % 2) * 0.03), 2);
    s.motif('sine', 0.2, [[880, 0.85, 0.5]]);
  },
  leaderCall(s) {
    for (const t of [0, 0.5])
      for (let i = 0; i < 6; i++)
        s.note('effects', 'square', i % 2 ? 1180 : 940, i % 2 ? 1180 : 940, 0.045, 0.13, s.now(t + i * 0.05));
  },
  suitcase(s) {
    s.motif('triangle', 0.34, [
      [[440, 392], 0, 0.3],
      [[415, 370], 0.32, 0.3],
      [[392, 311], 0.64, 0.6],
    ]);
    s.motif('sawtooth', 0.05, [[[660, 520], 0.1, 0.5]]);
  },
  countdown(s) {
    for (let i = 0; i < 4; i++)
      s.note('effects', 'square', i % 2 ? 900 : 1300, i % 2 ? 900 : 1300, 0.03, 0.22, s.now(i * 0.25));
    s.motif('sawtooth', 0.14, [[[520, 520], 1.0, 0.35]]);
  },
  newsVan(s) {
    s.motif('sawtooth', 0.14, [
      [392, 0, 0.1],
      [392, 0.12, 0.1],
      [392, 0.24, 0.1],
      [523, 0.36, 0.24],
      [466, 0.62, 0.12],
      [587, 0.76, 0.42],
    ]);
    s.motif('square', 0.08, [
      [196, 0, 0.3],
      [262, 0.36, 0.5],
    ]);
  },
  convoy(s) {
    s.motif('sawtooth', 0.12, [
      [[430, 860], 0, 0.45],
      [[860, 430], 0.45, 0.45],
      [[430, 860], 0.9, 0.45],
    ]);
  },
  gatekeeper(s) {
    for (const t of [0, 0.22, 0.44]) s.note('effects', 'sine', 130, 55, 0.14, 0.7, s.now(t));
    s.motif('sawtooth', 0.1, [[[80, 150], 0.75, 0.8]]);
  },
  speech(s) {
    s.motif('sine', 0.22, [[[1500, 2300], 0, 0.5]]);
    s.motif('square', 0.12, [
      [262, 0.55, 0.12],
      [330, 0.7, 0.12],
      [392, 0.85, 0.3],
    ]);
  },
  rumour(s) {
    for (let i = 0; i < 7; i++)
      s.note('effects', 'sine', 500 + s.rand() * 900, 700 + s.rand() * 900, 0.07, 0.2, s.now(i * 0.1));
    s.hiss('effects', 3000, 6000, 0.5, 0.12, s.now(0.1));
  },
  announce(s) {
    s.motif('sine', 0.32, [
      [784, 0, 0.4],
      [659, 0.38, 0.4],
      [523, 0.76, 0.6],
    ]);
    s.motif('sine', 0.1, [[[1900, 2500], 1.2, 0.35]]);
  },
};
