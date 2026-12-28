import type { Box } from '../types';

/** Side of one square. A person touches at most four. */
const SQUARE = 4;

/** Finds the few boxes near a point without looking at the others. For things that never move. */
export class SpatialGrid<T extends Box> {
  private readonly x0: number;
  private readonly z0: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly squares: number[][];
  /** When each item was last found, so that one lying in several squares is given once. */
  private readonly seen: Uint32Array;
  private question = 0;

  constructor(private readonly items: readonly T[]) {
    let [x0, x1, z0, z1] = [0, 0, 0, 0];
    for (const b of items) {
      x0 = Math.min(x0, b.x0);
      x1 = Math.max(x1, b.x1);
      z0 = Math.min(z0, b.z0);
      z1 = Math.max(z1, b.z1);
    }
    this.x0 = x0;
    this.z0 = z0;
    this.cols = Math.floor((x1 - x0) / SQUARE) + 1;
    this.rows = Math.floor((z1 - z0) / SQUARE) + 1;
    this.squares = Array.from({ length: this.cols * this.rows }, () => []);
    this.seen = new Uint32Array(items.length);
    items.forEach((b, i) => {
      for (let row = this.row(b.z0); row <= this.row(b.z1); row++)
        for (let col = this.col(b.x0); col <= this.col(b.x1); col++) this.squares[row * this.cols + col].push(i);
    });
  }

  /** Fills `into` with everything whose box comes within r of x, z, and returns how many there are. */
  near(x: number, z: number, r: number, into: T[]): number {
    into.length = 0;
    const { items, seen, squares, cols } = this;
    const question = ++this.question;
    const lastRow = this.row(z + r);
    const lastCol = this.col(x + r);
    for (let row = this.row(z - r); row <= lastRow; row++)
      for (let col = this.col(x - r); col <= lastCol; col++)
        for (const i of squares[row * cols + col]) {
          if (seen[i] === question) continue;
          seen[i] = question;
          const b = items[i];
          if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) into.push(b);
        }
    return into.length;
  }

  private col(x: number): number {
    return Math.min(this.cols - 1, Math.max(0, Math.floor((x - this.x0) / SQUARE)));
  }

  private row(z: number): number {
    return Math.min(this.rows - 1, Math.max(0, Math.floor((z - this.z0) / SQUARE)));
  }
}
