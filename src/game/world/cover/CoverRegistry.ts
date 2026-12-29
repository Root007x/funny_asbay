import type * as THREE from 'three';
import type { Point } from '../../core/math';
import type { ColliderKind } from '../collision/colliders';
import { SpotBook, type UsableSpot } from '../SpotBook';
import type { Footprint } from './shield';

/** What something is that one can hide behind. */
export type CoverType = Extract<ColliderKind, 'building' | 'wall' | 'stall' | 'vehicle' | 'furniture'>;

/** A place behind something. Whoever hides there faces it. */
export interface HidingPlace extends UsableSpot<'hide'> {
  readonly cover: CoverObject;
  /** How far it is to where the cover ends, and whether that end is on their left (1) or right (-1). */
  readonly edge: number;
  readonly side: 1 | -1;
}

/** Something large enough to hide behind, as it stands in the street. */
export interface CoverObject {
  readonly id: string;
  readonly type: CoverType;
  /** Where it is, how long and deep it is, and which way it lies. */
  readonly outline: Footprint;
  readonly height: number;
  /**
   * What of the street blocks the view there: the shapes that were drawn, not copies. The street itself is merged into
   * a few large meshes, so these are the nearest there is to an object of the scene.
   */
  readonly shapes: readonly THREE.Object3D[];
  readonly places: readonly HidingPlace[];
  /** The most people behind it at once. */
  readonly capacity: number;
}

const distance = (a: Readonly<Point>, b: Readonly<Point>) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Everything one can hide behind, and who hides where. It finds nothing by itself: findCovers() does once, when the
 * street is built, and whoever brings something large later can add() it and take it away again.
 */
export class CoverRegistry {
  private readonly covers = new Map<string, CoverObject>();
  private readonly book = new SpotBook();
  /** Goes up whenever a cover comes or goes. */
  version = 0;

  constructor(covers: Iterable<CoverObject> = []) {
    for (const cover of covers) this.add(cover);
  }

  get all(): readonly CoverObject[] {
    return [...this.covers.values()];
  }

  get count(): number {
    return this.covers.size;
  }

  /** How many places are reserved. */
  get taken(): number {
    return this.book.size;
  }

  /** Call the result to take it away again. */
  add(cover: CoverObject): () => boolean {
    if (this.covers.has(cover.id)) throw new Error(`There is a cover "${cover.id}" already.`);
    this.covers.set(cover.id, cover);
    this.version++;
    return () => this.covers.get(cover.id) === cover && this.remove(cover.id);
  }

  /** For something that is gone. Whoever was behind it has no place any more. */
  remove(id: string): boolean {
    const cover = this.covers.get(id);
    if (!cover) return false;
    for (const place of cover.places) this.book.vacate(place);
    this.version++;
    return this.covers.delete(id);
  }

  clear(): void {
    for (const id of [...this.covers.keys()]) this.remove(id);
  }

  /** Whether there is room for one more. */
  available(cover: CoverObject): boolean {
    return this.covers.get(cover.id) === cover && this.hidden(cover) < cover.capacity;
  }

  /** Whether one more could hide just there. */
  free(place: HidingPlace): boolean {
    return this.book.userOf(place) === null && this.available(place.cover);
  }

  /** Who has a place, or null. */
  userOf(place: HidingPlace): string | null {
    return this.book.userOf(place);
  }

  /** False, and nothing changes, if it is not free or the person has another place. */
  reserve(place: HidingPlace, who: string): boolean {
    if (this.book.userOf(place) === who) return true;
    return this.free(place) && this.book.reserve(place, who);
  }

  /** Gives up whatever place somebody has. False if they have none. */
  release(who: string): boolean {
    return this.book.release(who);
  }

  /** Calls back for every free place within a distance, in a straight line. */
  eachNear(at: Readonly<Point>, within: number, call: (place: HidingPlace) => void): void {
    for (const cover of this.covers.values()) {
      const { hw, hd } = cover.outline;
      // Nothing of it can be near enough.
      if (distance(cover.outline, at) > within + hw + hd + 1 || !this.available(cover)) continue;
      for (const place of cover.places)
        if (distance(place, at) <= within && this.book.userOf(place) === null) call(place);
    }
  }

  private hidden({ places }: CoverObject): number {
    let count = 0;
    for (const place of places) if (this.book.userOf(place) !== null) count++;
    return count;
  }
}
