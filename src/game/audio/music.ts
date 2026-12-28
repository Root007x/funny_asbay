import type { Synth } from './SoundSystem';

const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
/** Steps of the scale, one per sixteenth note; -1 rests. */
// prettier-ignore
const MELODY = [
  4, -1, 4, 5, 6, -1, 4, -1, 2, -1, 3, 4, 2, -1, 0, -1, 1, -1, 1, 2, 3, -1, 5, -1, 4, 3, 2, 3, 4, -1, -1, -1,
  7, -1, 7, 6, 5, -1, 6, -1, 4, -1, 5, 4, 2, -1, 4, -1, 3, -1, 3, 2, 1, -1, 3, -1, 2, 1, 0, 1, 0, -1, -1, -1,
];
const ROOTS = [0, 0, 5, 7, 0, 9, 5, 7];

/** Beats before the tune comes round again. */
export const TUNE_LENGTH = 128;

const hz = (semitones: number) => 220 * Math.pow(2, semitones / 12);

/** The length of one sixteenth note; a hot combo hurries the tune. */
export const beatLength = (heat: number): number => 60 / (126 + heat * 3) / 4;

/** Plays one sixteenth note of the tune at time `at`. */
export function playBeat(s: Synth, beat: number, at: number, length: number): void {
  const step = beat % 16;
  const note = MELODY[beat % MELODY.length];
  const root = ROOTS[Math.floor(beat / 16)];
  if (note >= 0) {
    const f = hz(SCALE[note] + 12);
    s.note('music', 'triangle', f, f, length * 2.2, 0.3, at);
    s.note('music', 'sawtooth', f * 2, f * 2, length * 0.9, 0.045, at);
  }
  if (step % 4 === 0) s.note('music', 'triangle', hz(root - 24), hz(root - 24), length * 2.4, 0.42, at);
  if (step % 4 === 2)
    for (const c of [0, 4, 7]) s.note('music', 'square', hz(root + c), hz(root + c), length * 0.8, 0.035, at);
  // The dhol: its low side, then its high side.
  if ([0, 6, 8, 14].includes(step)) s.note('music', 'sine', 170, 52, 0.17, 0.6, at);
  if ([3, 4, 11, 12].includes(step)) s.note('music', 'sine', 460, 300, 0.07, 0.24, at);
  if (step % 2 === 0) s.hiss('music', 7200, 6000, 0.035, step % 4 ? 0.16 : 0.08, at);
}
