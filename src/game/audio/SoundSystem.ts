import { tune } from '../config/tuning';
import type { EventId } from '../events/types';
import { ACTION_SOUNDS, type ActionSound } from './actionSounds';
import { EVENT_OPENINGS } from './eventSounds';
import { beatLength, playBeat, TUNE_LENGTH } from './music';

export type Bus = 'music' | 'effects' | 'voice';
/** [frequency, or the two ends of a slide; start; length], in seconds. */
export type MotifNote = readonly [frequency: number | readonly [number, number], start: number, length: number];

/** The instruments the game's sounds are written for. */
export interface Synth {
  /** One note that slides from f0 to f1. */
  note(bus: Bus, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, when?: number): void;
  /** A burst of filtered noise. */
  hiss(bus: Bus, f0: number, f1: number, dur: number, vol: number, when?: number, q?: number): void;
  /** A small tune on one voice. */
  motif(type: OscillatorType, vol: number, notes: readonly MotifNote[]): void;
  /** The audio clock, plus a delay. */
  now(delay?: number): number;
  /** Chance for sound only, apart from the gameplay's. */
  rand(): number;
}

interface Output {
  context: BaseAudioContext;
  master: GainNode;
  buses: Record<Bus, GainNode>;
  noise: AudioBuffer;
}

const VOWELS = [
  [780, 1250],
  [400, 2100],
  [320, 850],
  [520, 1800],
  [480, 950],
] as const;

const newContext = (): BaseAudioContext | null => (typeof AudioContext === 'undefined' ? null : new AudioContext());

/**
 * All sound is made here with Web Audio: effects, a bouncy tune and gibberish voices.
 * start() needs a key or a tap first; the levels follow the tuning live.
 */
export class SoundSystem implements Synth {
  muted = false;
  /** How hot the combo is, 0 to 8: hurries the music. */
  heat = 0;
  /** The next sixteenth note of the tune. */
  beat = 0;

  private output: Output | null = null;
  private nextBeatAt = 0;
  private seed = 7;

  constructor(private readonly createContext: () => BaseAudioContext | null = newContext) {}

  /** Opens the sound. Browsers allow it only from a key press or a tap. */
  start(): void {
    this.output ??= this.open();
    const context = this.output?.context;
    if (context instanceof AudioContext && context.state === 'suspended') void context.resume();
  }

  get running(): boolean {
    return this.output !== null;
  }

  /** How loud a bus is now, or null while there is no sound. */
  volumeOf(bus: Bus): number | null {
    return this.output?.buses[bus].gain.value ?? null;
  }

  /** Applies the volumes from the tuning, and the mute. */
  levels(): void {
    if (!this.output) return;
    const { master, buses } = this.output;
    master.gain.value = this.muted ? 0 : tune.volume;
    buses.music.gain.value = tune.music_volume;
    buses.effects.gain.value = tune.effects_volume;
    buses.voice.gain.value = tune.voice_volume;
  }

  mute(muted: boolean): void {
    this.muted = muted;
    this.levels();
  }

  dispose(): void {
    const context = this.output?.context;
    this.output = null;
    if (context instanceof AudioContext) void context.close();
  }

  // ---- Instruments

  rand(): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  now(delay = 0): number {
    return this.output ? this.output.context.currentTime + delay : 0;
  }

  note(bus: Bus, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, when = 0): void {
    if (!this.output) return;
    const { context, buses } = this.output;
    const t = Math.max(context.currentTime, when);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(f0, t);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    oscillator.connect(gain).connect(buses[bus]);
    oscillator.start(t);
    oscillator.stop(t + dur + 0.02);
  }

  hiss(bus: Bus, f0: number, f1: number, dur: number, vol: number, when = 0, q = 1.2): void {
    if (!this.output) return;
    const { context, buses, noise } = this.output;
    const t = Math.max(context.currentTime, when);
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(f1, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    source.connect(filter).connect(gain).connect(buses[bus]);
    source.start(t);
    source.stop(t + dur + 0.02);
  }

  motif(type: OscillatorType, vol: number, notes: readonly MotifNote[]): void {
    for (const [frequency, start, length] of notes) {
      const [from, to] = typeof frequency === 'number' ? [frequency, frequency] : frequency;
      this.note('effects', type, from, to, length, vol, this.now(start));
    }
  }

  // ---- The chase

  /** One footstep: the player's own, or somebody else's. */
  step(own: boolean): void {
    if (own) this.note('effects', 'triangle', 190, 90, 0.06, 0.16);
    else this.note('effects', 'square', 420 + this.rand() * 160, 760, 0.045, 0.035);
  }

  swing(): void {
    this.hiss('effects', 500, 2600, 0.26, 0.7);
  }

  /** Fully charged. */
  charged(): void {
    this.note('effects', 'triangle', 880, 880, 0.08, 0.2);
    this.note('effects', 'triangle', 1320, 1320, 0.14, 0.2, this.now(0.07));
  }

  /** Lower than a swing; power, 0 to 1, makes it longer and louder. */
  heavySwing(power: number): void {
    this.hiss('effects', 180, 1200 + power * 900, 0.3 + power * 0.2, 0.6 + power * 0.4);
  }

  /** Somebody flies out of the park: a whistle that goes up and away. */
  six(): void {
    this.note('effects', 'sine', 500, 1900, 0.9, 0.22, this.now(0.12));
  }

  /** The knock of a bat, louder with more power. */
  batKnock(power: number): void {
    const vol = 0.2 + power * 0.35;
    this.note('effects', 'square', 520, 170, 0.06, vol * 0.6);
    this.note('effects', 'triangle', 240, 80, 0.16, vol);
  }

  /** A catch: a smack, a slide whistle and a chord that climbs with the combo. */
  tag(combo: number): void {
    this.hiss('effects', 2400, 500, 0.12, 0.9);
    this.note('effects', 'square', 160, 60, 0.12, 0.3);
    this.note('effects', 'sine', 300, 980, 0.18, 0.4, this.now(0.04));
    this.note('effects', 'sine', 980, 240, 0.32, 0.3, this.now(0.2));
    const f = 523 * Math.pow(2, (Math.min(combo, 12) * 2) / 12);
    [1, 1.25, 1.5].forEach((k, i) => {
      this.note('effects', 'triangle', f * k, f * k, 0.13, 0.24, this.now(0.07 * i + 0.05));
    });
  }

  gasp(): void {
    this.note('effects', 'sine', 380, 1350, 0.16, 0.36);
    this.note('effects', 'sine', 1350, 900, 0.12, 0.2, this.now(0.16));
  }

  poof(): void {
    this.hiss('effects', 1400, 260, 0.3, 0.45);
  }

  /** The combo ran out. */
  lost(): void {
    this.note('effects', 'sawtooth', 330, 300, 0.18, 0.14);
    this.note('effects', 'sawtooth', 262, 180, 0.4, 0.16, this.now(0.18));
  }

  /** A new kind of character joins. */
  arrive(): void {
    [392, 523, 659].forEach((f, i) => {
      this.note('effects', 'square', f, f, 0.1, 0.1, this.now(i * 0.09));
    });
  }

  moo(): void {
    this.note('effects', 'sawtooth', 150, 105, 0.9, 0.16);
    this.note('effects', 'triangle', 152, 104, 0.9, 0.3);
  }

  click(): void {
    this.note('effects', 'square', 620, 880, 0.06, 0.12);
  }

  // ---- The random events

  opening(id: EventId): void {
    if (this.output) EVENT_OPENINGS[id](this);
  }

  act(name: ActionSound): void {
    if (this.output) ACTION_SOUNDS[name](this);
  }

  // prettier-ignore
  prize(): void {
    this.motif('square', 0.13, [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.16], [784, 0.47, 0.08], [1047, 0.56, 0.4]]);
    this.motif('triangle', 0.25, [[262, 0, 0.3], [392, 0.3, 0.6]]);
  }

  // prettier-ignore
  pity(): void {
    this.motif('triangle', 0.3, [[392, 0, 0.2], [370, 0.22, 0.2], [349, 0.44, 0.2], [[330, 260], 0.66, 0.6]]);
  }

  // ---- Voices and music

  /** Gibberish speech: a buzzing voice through two moving vowel filters, one syllable per few letters. */
  talk(words: string, pitch: number, panic: boolean): void {
    if (!this.output) return;
    const { context, buses } = this.output;
    const syllables = Math.min(8, Math.max(2, Math.round(words.length / 4)));
    const length = panic ? 0.1 : 0.13;
    for (let i = 0; i < syllables; i++) {
      const t = this.now(i * (length + 0.018));
      const last = i === syllables - 1;
      const oscillator = context.createOscillator();
      const vowel = VOWELS[Math.floor(this.rand() * VOWELS.length)];
      const f = 165 * pitch * (panic ? 1.35 : 1) * (0.86 + this.rand() * 0.34);
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(f, t);
      oscillator.frequency.linearRampToValueAtTime(f * (last ? 1.5 : 0.92), t + length);
      vowel.forEach((formant, k) => {
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        filter.type = 'bandpass';
        filter.Q.value = 7;
        filter.frequency.value = formant * (0.9 + pitch * 0.12);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(k === 0 ? 0.9 : 0.5, t + 0.02);
        gain.gain.linearRampToValueAtTime(0.0001, t + length);
        oscillator.connect(filter).connect(gain).connect(buses.voice);
      });
      oscillator.start(t);
      oscillator.stop(t + length + 0.01);
    }
  }

  /** Keeps the tune a moment ahead of the clock; call once a drawn frame. */
  updateMusic(playing: boolean): void {
    if (!this.output) return;
    const t = this.output.context.currentTime;
    if (!playing || this.nextBeatAt < t - 0.3) this.nextBeatAt = Math.max(this.nextBeatAt, t + 0.05);
    if (!playing) return;
    const length = beatLength(this.heat);
    while (this.nextBeatAt < t + 0.12) {
      playBeat(this, this.beat % TUNE_LENGTH, this.nextBeatAt, length);
      this.nextBeatAt += length;
      this.beat++;
    }
  }

  private open(): Output | null {
    const context = this.createContext();
    if (!context) return null;
    const master = context.createGain();
    master.connect(context.destination);
    const bus = () => {
      const gain = context.createGain();
      gain.connect(master);
      return gain;
    };
    const noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.5), context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = this.rand() * 2 - 1;
    this.output = { context, master, buses: { music: bus(), effects: bus(), voice: bus() }, noise };
    this.levels();
    this.nextBeatAt = context.currentTime + 0.1;
    return this.output;
  }
}
