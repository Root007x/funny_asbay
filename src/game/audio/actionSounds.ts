import type { Synth } from './SoundSystem';

export type ActionSound =
  | 'reel'
  | 'pass'
  | 'bonk'
  | 'creak'
  | 'beep'
  | 'flash'
  | 'ring'
  | 'answer'
  | 'open'
  | 'found'
  | 'tock'
  | 'reset'
  | 'bat'
  | 'paper'
  | 'cluck'
  | 'honk'
  | 'right'
  | 'wrong'
  | 'clap'
  | 'boo'
  | 'beat'
  | 'burst'
  | 'unplug'
  | 'drone';

/** The working sounds of the random events. */
export const ACTION_SOUNDS: Record<ActionSound, (s: Synth) => void> = {
  reel(s) {
    s.motif('square', 0.16, [[[300, 120], 0, 0.07]]);
    s.motif('triangle', 0.3, [[1175, 0.06, 0.18]]);
  },
  pass(s) {
    s.motif('triangle', 0.3, [
      [523, 0, 0.08],
      [784, 0.08, 0.2],
    ]);
  },
  bonk(s) {
    s.note('effects', 'square', 140, 60, 0.18, 0.4);
    s.motif('triangle', 0.25, [[[700, 380], 0.03, 0.2]]);
  },
  creak(s) {
    s.motif('sawtooth', 0.05, [[[120, 240], 0, 0.4]]);
  },
  beep(s) {
    s.motif('square', 0.07, [[1000, 0, 0.05]]);
  },
  flash(s) {
    s.hiss('effects', 6000, 1800, 0.09, 0.9, 0, 0.8);
    s.motif('sine', 0.18, [[[1800, 3600], 0.08, 0.35]]);
  },
  ring(s) {
    for (let i = 0; i < 6; i++)
      s.note('effects', 'square', i % 2 ? 1180 : 940, i % 2 ? 1180 : 940, 0.045, 0.07, s.now(i * 0.05));
  },
  answer(s) {
    s.motif('sine', 0.3, [
      [480, 0, 0.12],
      [620, 0.12, 0.12],
    ]);
    s.hiss('effects', 2500, 3500, 0.25, 0.2, s.now(0.25));
  },
  open(s) {
    s.motif('square', 0.12, [[[220, 520], 0, 0.1]]);
    s.hiss('effects', 900, 2400, 0.16, 0.4);
  },
  found(s) {
    s.motif('triangle', 0.32, [
      [659, 0, 0.1],
      [831, 0.1, 0.1],
      [988, 0.2, 0.28],
    ]);
  },
  tock(s) {
    s.motif('square', 0.1, [[1300, 0, 0.025]]);
  },
  reset(s) {
    s.motif('sawtooth', 0.16, [[[900, 180], 0, 0.45]]);
  },
  bat(s) {
    s.motif('sine', 0.4, [[[240, 1500], 0, 0.5]]);
    s.hiss('effects', 2400, 500, 0.12, 0.8);
  },
  paper(s) {
    s.hiss('effects', 2600, 5200, 0.12, 0.5);
    s.motif('triangle', 0.24, [[784, 0.05, 0.12]]);
  },
  cluck(s) {
    s.motif('sawtooth', 0.13, [
      [[700, 1100], 0, 0.06],
      [[800, 1200], 0.09, 0.06],
      [[900, 1700], 0.18, 0.16],
    ]);
  },
  honk(s) {
    s.motif('sawtooth', 0.11, [
      [415, 0, 0.35],
      [523, 0, 0.35],
    ]);
  },
  right(s) {
    s.motif('square', 0.14, [
      [660, 0, 0.1],
      [990, 0.1, 0.25],
    ]);
  },
  wrong(s) {
    s.motif('sawtooth', 0.16, [[[180, 120], 0, 0.45]]);
  },
  clap(s) {
    for (let i = 0; i < 9; i++) s.hiss('effects', 1300 + s.rand() * 900, 1000, 0.035, 0.45, s.now(s.rand() * 0.4), 1.5);
  },
  boo(s) {
    s.motif('sawtooth', 0.08, [
      [[190, 130], 0, 0.5],
      [[230, 150], 0.05, 0.5],
    ]);
  },
  beat(s) {
    s.note('effects', 'sine', 180, 60, 0.12, 0.35);
  },
  burst(s) {
    s.hiss('effects', 1800, 400, 0.07, 0.9);
    s.motif('sine', 0.3, [[[900, 200], 0, 0.14]]);
  },
  unplug(s) {
    s.motif('sawtooth', 0.18, [[[800, 60], 0, 0.5]]);
  },
  drone(s) {
    s.motif('square', 0.045, [
      [330, 0, 0.12],
      [294, 0.14, 0.12],
      [330, 0.28, 0.12],
      [262, 0.42, 0.2],
    ]);
  },
};
