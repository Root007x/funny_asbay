import type { Point } from '../core/math';
import { CELL, type NavGrid } from './NavGrid';

/** Whoever stands so near to a wall that their own square counts as blocked begins at a free one this near. */
const ASIDE = 1.1;
/** Between two looks along a straight line. */
const BIT = CELL / 2;

const nothing = () => false;

/**
 * Finds ways on the grid, but only near a place, so it costs little. It always works in the same memory: what is asked
 * about a place counts until the next explore().
 */
export class WayFinder {
  /** Free squares that can be reached, the nearest first. Only the first `count` count. */
  private readonly found: Int32Array;
  private readonly steps: Int32Array;
  private readonly cameFrom: Int32Array;
  /** In which search a square was found: this saves emptying everything each time. */
  private readonly foundIn: Int32Array;
  private search = 0;
  private count = 0;
  private closed: (x: number, z: number) => boolean = nothing;

  constructor(readonly nav: NavGrid) {
    const size = nav.cols * nav.rows;
    this.found = new Int32Array(size);
    this.steps = new Int32Array(size);
    this.cameFrom = new Int32Array(size);
    this.foundIn = new Int32Array(size);
  }

  /** Looks at everything within that walk of a place, and says how many squares that is. closed: also not to enter. */
  explore(from: Readonly<Point>, reach: number, closed: (x: number, z: number) => boolean = nothing): number {
    const { nav, found, steps, cameFrom, foundIn } = this;
    this.search++;
    this.count = 0;
    this.closed = closed;
    const start = this.freeCellNear(from);
    if (start < 0) return 0;
    this.note(start, start, 0);
    const most = Math.floor(reach / CELL);
    const { cols, rows } = nav;
    for (let i = 0; i < this.count; i++) {
      const cell = found[i];
      const walked = steps[cell] + 1;
      if (walked > most) break;
      const column = cell % cols;
      const row = (cell - column) / cols;
      // On to the side they came from last, so that ways across open ground are stairs and not one large corner.
      const upright = Math.abs(cell - cameFrom[cell]) === 1;
      for (let k = 0; k < 4; k++) {
        const along = k < 2 !== upright;
        const step = k % 2 ? 1 : -1;
        const at = along ? column + step : row + step;
        if (at < 0 || at >= (along ? cols : rows)) continue;
        const next = cell + (along ? step : step * cols);
        if (foundIn[next] === this.search || nav.walledAt(next)) continue;
        const { x, z } = nav.centreOf(next);
        if (!closed(x, z)) this.note(next, cell, walked);
      }
    }
    return this.count;
  }

  /** One of the squares that were found: 0 is the start, the last the farthest away. */
  cell(index: number): number {
    return this.found[index];
  }

  /** How far it is to walk to a square, or -1 if it was not found. */
  walkTo(cell: number): number {
    return cell >= 0 && this.foundIn[cell] === this.search ? this.steps[cell] * CELL : -1;
  }

  /** The first index at which the walk is at least that long; the count if there is none. */
  firstAtLeast(walk: number): number {
    let [low, high] = [0, this.count];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.steps[this.found[middle]] * CELL < walk) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** The way to a square that was found: only its corners, and the square itself at the end. */
  wayTo(cell: number): Point[] {
    const { nav, cameFrom } = this;
    const squares: Point[] = [];
    for (let at = cell; squares.length <= this.count; at = cameFrom[at]) {
      squares.push(nav.centreOf(at));
      if (cameFrom[at] === at) break;
    }
    squares.reverse();
    const corners: Point[] = [];
    let last = squares[0];
    for (let i = 1; i < squares.length; i++) {
      if (this.straight(last, squares[i], this.closed)) continue;
      last = squares[i - 1];
      corners.push(last);
    }
    corners.push(squares[squares.length - 1]);
    return corners;
  }

  /** Whether one can walk straight from one place to another. */
  straight(a: Readonly<Point>, b: Readonly<Point>, closed: (x: number, z: number) => boolean = nothing): boolean {
    const { nav } = this;
    const bits = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / BIT);
    for (let i = 1; i <= bits; i++) {
      const x = a.x + ((b.x - a.x) * i) / bits;
      const z = a.z + ((b.z - a.z) * i) / bits;
      if (nav.blocked(x, z) || closed(x, z)) return false;
    }
    return true;
  }

  private note(cell: number, from: number, walked: number): void {
    this.found[this.count++] = cell;
    this.steps[cell] = walked;
    this.cameFrom[cell] = from;
    this.foundIn[cell] = this.search;
  }

  private freeCellNear({ x, z }: Readonly<Point>): number {
    const { nav } = this;
    const own = nav.cellOf(x, z);
    if (own >= 0 && !nav.walledAt(own)) return own;
    let best = -1;
    let least = ASIDE;
    for (let dz = -ASIDE; dz <= ASIDE; dz += CELL) {
      for (let dx = -ASIDE; dx <= ASIDE; dx += CELL) {
        const cell = nav.cellOf(x + dx, z + dz);
        if (cell < 0 || nav.walledAt(cell)) continue;
        const at = nav.centreOf(cell);
        const away = Math.hypot(at.x - x, at.z - z);
        if (away < least) [best, least] = [cell, away];
      }
    }
    return best;
  }
}
