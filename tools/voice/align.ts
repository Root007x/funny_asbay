/**
 * Which stretches of one long reading belong to which line, judged by what is heard in each stretch. A stretch that
 * matches no line is left out, and a line that no stretches match gets nothing: better no clip than the wrong words.
 */

/** How alike the heard and the written words must be, from 0 to 1. */
const MATCH = 0.82;
/** The most stretches one line may be read in. */
const PIECES = 12;

/** The letters alone, with spellings that sound the same made the same. */
export function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[^\p{L}\p{M}\p{N}]|\u09bc/gu, '')
    .replace(/\u09c0/g, '\u09bf')
    .replace(/\u09c2/g, '\u09c1')
    .replace(/\u09a3/g, '\u09a8')
    .replace(/[\u09b6\u09b7]/g, '\u09b8');
}

/** 1 for the same words, less for every letter that would have to change. */
export function alike(a: string, b: string): number {
  const x = plain(a);
  const y = plain(b);
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++)
      next.push(Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)));
    row = next;
  }
  return 1 - row[y.length] / Math.max(x.length, y.length, 1);
}

/** For each line, the first and last of the stretches it is read in, or null. The lines are read in their order. */
export function align(lines: readonly string[], heard: readonly string[]): ([number, number] | null)[] {
  // best[i][j]: the most likeness the first i lines can find in the first j stretches, and how.
  const best = Array.from({ length: lines.length + 1 }, () => new Array<number>(heard.length + 1).fill(0));
  const from = best.map((row) => row.map(() => -1));
  for (let i = 1; i <= lines.length; i++) {
    for (let j = 1; j <= heard.length; j++) {
      // This line is nowhere, or this stretch is no line's.
      best[i][j] = Math.max(best[i - 1][j], best[i][j - 1]);
      for (let a = j - 1; a >= Math.max(0, j - PIECES); a--) {
        const score = alike(lines[i - 1], heard.slice(a, j).join(' '));
        if (score >= MATCH && best[i - 1][a] + score > best[i][j]) {
          best[i][j] = best[i - 1][a] + score;
          from[i][j] = a;
        }
      }
    }
  }
  const found: ([number, number] | null)[] = lines.map(() => null);
  for (let i = lines.length, j = heard.length; i > 0 && j > 0;) {
    if (from[i][j] >= 0) {
      found[i - 1] = [from[i][j], j - 1];
      j = from[i][j];
      i--;
    } else if (best[i][j] === best[i - 1][j]) i--;
    else j--;
  }
  return found;
}
