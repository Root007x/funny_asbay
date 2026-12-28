import * as THREE from 'three';
import type { CharacterKind } from '../../characters/cast';
import type { Speaker } from '../../effects/SpeechBubbles';

/** A number in Bengali digits. */
export const bengaliDigits = (n: number): string => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

/** Gives a mouth to a thing, with the voice of one of the cast. */
export const mouthAt = (x: number, y: number, z: number, kind: CharacterKind): Speaker => ({
  kind,
  bubble: null,
  mouth: new THREE.Vector3(x, y, z),
});

/** The item with the smallest distance, or null when there is none below the limit. */
export function closest<T>(items: Iterable<T>, distance: (item: T) => number, limit = 1e9): T | null {
  let best: T | null = null;
  let least = limit;
  for (const item of items) {
    const d = distance(item);
    if (d < least) {
      least = d;
      best = item;
    }
  }
  return best;
}
