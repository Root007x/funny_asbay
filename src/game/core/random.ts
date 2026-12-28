export type Rng = () => number;

/** A small seeded generator (mulberry32): the same seed always gives the same run. */
export function mulberry(seed: number): Rng {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The gameplay's only source of chance. Gameplay code never calls Math.random. */
export class SeededRandom {
  private source: Rng;

  constructor(seed: number) {
    this.source = mulberry(seed);
  }

  reseed(seed: number): void {
    this.source = mulberry(seed);
  }

  /** Bound, so it can be handed out as a plain function. */
  readonly next: Rng = () => this.source();

  readonly pick = <T>(list: readonly T[]): T => list[Math.floor(this.source() * list.length)];
}
