import type { CoverPoint } from './findCovers';

/**
 * Hiding places by hand, for where a person sees one and the outlines of things do not lead to it. They are checked like
 * all the others: one that has no room, no way to it or no cover is left out, and `?hiding=1` shows which are there.
 */
export const COVER_POINTS: readonly CoverPoint[] = [
  { what: 'Inside the university wall, between the bicycle and the corner', x: 25.4, z: -9.15 },
];
