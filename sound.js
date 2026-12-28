// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// All sound is made here with Web Audio: effects, a bouncy tune and gibberish voices.
'use strict';

/** The game's sound. start() needs a key or a tap first; levels follow config.js live. */
const Sound = {
  ac: null, bus: {}, muted: false, next: 0, beat: 0, seed: 7, heat: 0,
  rand() { this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; },
  start() {
    if (!this.ac) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ac = window.GAME_AUDIO || (Ctx && new Ctx()); // a check may inject one
      if (!ac) return;
      this.ac = ac; this.out = ac.createGain(); this.out.connect(ac.destination);
      for (const b of ['music', 'effects', 'voice']) { this.bus[b] = ac.createGain(); this.bus[b].connect(this.out); }
      const n = this.noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = this.rand() * 2 - 1;
      this.levels(); this.next = ac.currentTime + 0.1;
    }
    if (this.ac.state === 'suspended' && this.ac.resume) this.ac.resume();
  },
  levels() {
    if (!this.ac) return;
    this.out.gain.value = this.muted ? 0 : CONFIG.volume.value;
    for (const b of ['music', 'effects', 'voice']) this.bus[b].gain.value = CONFIG[b + '_volume'].value;
  },
  mute(m) { this.muted = m; this.levels(); },
  /** One note that slides from f0 to f1. */
  note(bus, type, f0, f1, dur, vol, when = 0) {
    if (!this.ac) return;
    const t = Math.max(this.ac.currentTime, when || this.ac.currentTime), o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g).connect(this.bus[bus]); o.start(t); o.stop(t + dur + 0.02);
  },
  /** A burst of filtered noise. */
  hiss(bus, f0, f1, dur, vol, when = 0, q = 1.2) {
    if (!this.ac) return;
    const t = Math.max(this.ac.currentTime, when || this.ac.currentTime), s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    s.connect(f).connect(g).connect(this.bus[bus]); s.start(t); s.stop(t + dur + 0.02);
  },
  now(d = 0) { return this.ac ? this.ac.currentTime + d : 0; },
  step(own) { if (own) this.note('effects', 'triangle', 190, 90, 0.06, 0.16); else this.note('effects', 'square', 420 + this.rand() * 160, 760, 0.045, 0.035); },
  swing() { this.hiss('effects', 500, 2600, 0.26, 0.7); },
  tag(combo) {
    this.hiss('effects', 2400, 500, 0.12, 0.9); this.note('effects', 'square', 160, 60, 0.12, 0.3);
    this.note('effects', 'sine', 300, 980, 0.18, 0.4, this.now(0.04)); this.note('effects', 'sine', 980, 240, 0.32, 0.3, this.now(0.2));
    const f = 523 * Math.pow(2, Math.min(combo, 12) * 2 / 12); [1, 1.25, 1.5].forEach((k, i) => this.note('effects', 'triangle', f * k, f * k, 0.13, 0.24, this.now(0.07 * i + 0.05)));
  },
  gasp() { this.note('effects', 'sine', 380, 1350, 0.16, 0.36); this.note('effects', 'sine', 1350, 900, 0.12, 0.2, this.now(0.16)); },
  poof() { this.hiss('effects', 1400, 260, 0.3, 0.45); },
  lost() { this.note('effects', 'sawtooth', 330, 300, 0.18, 0.14); this.note('effects', 'sawtooth', 262, 180, 0.4, 0.16, this.now(0.18)); },
  arrive() { [392, 523, 659].forEach((f, i) => this.note('effects', 'square', f, f, 0.1, 0.1, this.now(i * 0.09))); },
  moo() { this.note('effects', 'sawtooth', 150, 105, 0.9, 0.16); this.note('effects', 'triangle', 152, 104, 0.9, 0.3); },
  /** Plays a small tune: [frequency, start, length] each, on one voice. */
  motif(type, vol, notes) { for (const [f, t, d] of notes) this.note('effects', type, Array.isArray(f) ? f[0] : f, Array.isArray(f) ? f[1] : f, d, vol, this.now(t)); },
  // One opening sound and one working sound for each random event
  events: {
    returnDate(s) { for (let i = 0; i < 9; i++) s.note('effects', 'square', 500 + i * 70, 460 + i * 70, 0.035, 0.12, s.now(i * 0.06)); s.motif('triangle', 0.3, [[1047, 0.58, 0.16], [1319, 0.7, 0.3]]); },
    gate(s) { s.motif('sawtooth', 0.12, [[[95, 210], 0, 0.7], [[210, 90], 0.72, 0.5]]); s.note('effects', 'square', 70, 45, 0.2, 0.3, s.now(1.2)); },
    press(s) { for (let i = 0; i < 6; i++) s.hiss('effects', 5200, 2600, 0.05, 0.5, s.now(i * 0.13 + (i % 2) * 0.03), 2); s.motif('sine', 0.2, [[880, 0.85, 0.5]]); },
    leaderCall(s) { for (const t of [0, 0.5]) for (let i = 0; i < 6; i++) s.note('effects', 'square', i % 2 ? 1180 : 940, i % 2 ? 1180 : 940, 0.045, 0.13, s.now(t + i * 0.05)); },
    suitcase(s) { s.motif('triangle', 0.34, [[[440, 392], 0, 0.3], [[415, 370], 0.32, 0.3], [[392, 311], 0.64, 0.6]]); s.motif('sawtooth', 0.05, [[[660, 520], 0.1, 0.5]]); },
    countdown(s) { for (let i = 0; i < 4; i++) s.note('effects', 'square', i % 2 ? 900 : 1300, i % 2 ? 900 : 1300, 0.03, 0.22, s.now(i * 0.25)); s.motif('sawtooth', 0.14, [[[520, 520], 1.0, 0.35]]); },
    newsVan(s) { s.motif('sawtooth', 0.14, [[392, 0, 0.1], [392, 0.12, 0.1], [392, 0.24, 0.1], [523, 0.36, 0.24], [466, 0.62, 0.12], [587, 0.76, 0.42]]); s.motif('square', 0.08, [[196, 0, 0.3], [262, 0.36, 0.5]]); },
    convoy(s) { s.motif('sawtooth', 0.12, [[[430, 860], 0, 0.45], [[860, 430], 0.45, 0.45], [[430, 860], 0.9, 0.45]]); },
    gatekeeper(s) { for (const t of [0, 0.22, 0.44]) s.note('effects', 'sine', 130, 55, 0.14, 0.7, s.now(t)); s.motif('sawtooth', 0.1, [[[80, 150], 0.75, 0.8]]); },
    speech(s) { s.motif('sine', 0.22, [[[1500, 2300], 0, 0.5]]); s.motif('square', 0.12, [[262, 0.55, 0.12], [330, 0.7, 0.12], [392, 0.85, 0.3]]); },
    rumour(s) { for (let i = 0; i < 7; i++) s.note('effects', 'sine', 500 + s.rand() * 900, 700 + s.rand() * 900, 0.07, 0.2, s.now(i * 0.1)); s.hiss('effects', 3000, 6000, 0.5, 0.12, s.now(0.1)); },
    announce(s) { s.motif('sine', 0.32, [[784, 0, 0.4], [659, 0.38, 0.4], [523, 0.76, 0.6]]); s.motif('sine', 0.1, [[[1900, 2500], 1.2, 0.35]]); },
  },
  acts: {
    reel(s) { s.motif('square', 0.16, [[[300, 120], 0, 0.07]]); s.motif('triangle', 0.3, [[1175, 0.06, 0.18]]); },
    pass(s) { s.motif('triangle', 0.3, [[523, 0, 0.08], [784, 0.08, 0.2]]); }, bonk(s) { s.note('effects', 'square', 140, 60, 0.18, 0.4); s.motif('triangle', 0.25, [[[700, 380], 0.03, 0.2]]); },
    creak(s) { s.motif('sawtooth', 0.05, [[[120, 240], 0, 0.4]]); }, beep(s) { s.motif('square', 0.07, [[1000, 0, 0.05]]); }, flash(s) { s.hiss('effects', 6000, 1800, 0.09, 0.9, 0, 0.8); s.motif('sine', 0.18, [[[1800, 3600], 0.08, 0.35]]); },
    ring(s) { for (let i = 0; i < 6; i++) s.note('effects', 'square', i % 2 ? 1180 : 940, i % 2 ? 1180 : 940, 0.045, 0.07, s.now(i * 0.05)); }, answer(s) { s.motif('sine', 0.3, [[480, 0, 0.12], [620, 0.12, 0.12]]); s.hiss('effects', 2500, 3500, 0.25, 0.2, s.now(0.25)); },
    open(s) { s.motif('square', 0.12, [[[220, 520], 0, 0.1]]); s.hiss('effects', 900, 2400, 0.16, 0.4); }, found(s) { s.motif('triangle', 0.32, [[659, 0, 0.1], [831, 0.1, 0.1], [988, 0.2, 0.28]]); },
    tock(s) { s.motif('square', 0.1, [[1300, 0, 0.025]]); }, reset(s) { s.motif('sawtooth', 0.16, [[[900, 180], 0, 0.45]]); }, bat(s) { s.motif('sine', 0.4, [[[240, 1500], 0, 0.5]]); s.hiss('effects', 2400, 500, 0.12, 0.8); },
    paper(s) { s.hiss('effects', 2600, 5200, 0.12, 0.5); s.motif('triangle', 0.24, [[784, 0.05, 0.12]]); }, cluck(s) { s.motif('sawtooth', 0.13, [[[700, 1100], 0, 0.06], [[800, 1200], 0.09, 0.06], [[900, 1700], 0.18, 0.16]]); }, honk(s) { s.motif('sawtooth', 0.11, [[415, 0, 0.35], [523, 0, 0.35]]); },
    right(s) { s.motif('square', 0.14, [[660, 0, 0.1], [990, 0.1, 0.25]]); }, wrong(s) { s.motif('sawtooth', 0.16, [[[180, 120], 0, 0.45]]); },
    clap(s) { for (let i = 0; i < 9; i++) s.hiss('effects', 1300 + s.rand() * 900, 1000, 0.035, 0.45, s.now(s.rand() * 0.4), 1.5); }, boo(s) { s.motif('sawtooth', 0.08, [[[190, 130], 0, 0.5], [[230, 150], 0.05, 0.5]]); }, beat(s) { s.note('effects', 'sine', 180, 60, 0.12, 0.35); },
    burst(s) { s.hiss('effects', 1800, 400, 0.07, 0.9); s.motif('sine', 0.3, [[[900, 200], 0, 0.14]]); }, unplug(s) { s.motif('sawtooth', 0.18, [[[800, 60], 0, 0.5]]); }, drone(s) { s.motif('square', 0.045, [[330, 0, 0.12], [294, 0.14, 0.12], [330, 0.28, 0.12], [262, 0.42, 0.2]]); },
  },
  opening(id) { if (this.ac && this.events[id]) this.events[id](this); },
  act(name) { if (this.ac) this.acts[name](this); },
  prize() { this.motif('square', 0.13, [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.16], [784, 0.47, 0.08], [1047, 0.56, 0.4]]); this.motif('triangle', 0.25, [[262, 0, 0.3], [392, 0.3, 0.6]]); },
  pity() { this.motif('triangle', 0.3, [[392, 0, 0.2], [370, 0.22, 0.2], [349, 0.44, 0.2], [[330, 260], 0.66, 0.6]]); },
  click() { this.note('effects', 'square', 620, 880, 0.06, 0.12); },
  /** Gibberish speech: a buzzing voice through two moving vowel filters, one syllable per few letters. */
  talk(words, pitch, panic) {
    if (!this.ac) return;
    const n = Math.min(8, Math.max(2, Math.round(words.length / 4))), len = panic ? 0.1 : 0.13;
    const vowels = [[780, 1250], [400, 2100], [320, 850], [520, 1800], [480, 950]];
    for (let i = 0; i < n; i++) {
      const t = this.now(i * (len + 0.018)), o = this.ac.createOscillator(), v = vowels[Math.floor(this.rand() * 5)], end = i === n - 1;
      const f = 165 * pitch * (panic ? 1.35 : 1) * (0.86 + this.rand() * 0.34); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (end ? 1.5 : 0.92), t + len);
      for (const [k, vol] of [[0, 0.9], [1, 0.5]]) {
        const b = this.ac.createBiquadFilter(), g = this.ac.createGain(); b.type = 'bandpass'; b.Q.value = 7; b.frequency.value = v[k] * (0.9 + pitch * 0.12);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.linearRampToValueAtTime(0.0001, t + len);
        o.connect(b).connect(g).connect(this.bus.voice);
      }
      o.start(t); o.stop(t + len + 0.01);
    }
  },
  /** Keeps the tune a moment ahead of the clock; call once a drawn frame. */
  music(playing) {
    if (!this.ac) return;
    const t = this.ac.currentTime; if (!playing || this.next < t - 0.3) this.next = Math.max(this.next, t + 0.05);
    if (!playing) return;
    const S = 60 / (126 + this.heat * 3) / 4, deg = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16], hz = d => 220 * Math.pow(2, d / 12);
    const tune = [4, -1, 4, 5, 6, -1, 4, -1, 2, -1, 3, 4, 2, -1, 0, -1, 1, -1, 1, 2, 3, -1, 5, -1, 4, 3, 2, 3, 4, -1, -1, -1,
      7, -1, 7, 6, 5, -1, 6, -1, 4, -1, 5, 4, 2, -1, 4, -1, 3, -1, 3, 2, 1, -1, 3, -1, 2, 1, 0, 1, 0, -1, -1, -1];
    const root = [0, 0, 5, 7, 0, 9, 5, 7];
    while (this.next < t + 0.12) {
      const b = this.beat % 128, k = b % 16, w = this.next, m = tune[b % 64], r = root[Math.floor((b % 128) / 16)];
      if (m >= 0) { const f = hz(deg[m] + 12); this.note('music', 'triangle', f, f, S * 2.2, 0.3, w); this.note('music', 'sawtooth', f * 2, f * 2, S * 0.9, 0.045, w); }
      if (k % 4 === 0) this.note('music', 'triangle', hz(r - 24), hz(r - 24), S * 2.4, 0.42, w);
      if (k % 4 === 2) for (const c of [0, 4, 7]) this.note('music', 'square', hz(r + c), hz(r + c), S * 0.8, 0.035, w);
      if (k === 0 || k === 6 || k === 8 || k === 14) this.note('music', 'sine', 170, 52, 0.17, 0.6, w); // the dhol's low side
      if (k === 3 || k === 4 || k === 11 || k === 12) this.note('music', 'sine', 460, 300, 0.07, 0.24, w);
      if (k % 2 === 0) this.hiss('music', 7200, 6000, 0.035, k % 4 ? 0.16 : 0.08, w);
      this.next += S; this.beat++;
    }
  },
};
