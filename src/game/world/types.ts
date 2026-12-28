/** A wall seen from above. */
export interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Something round to bump into. */
export interface Solid {
  x: number;
  z: number;
  r: number;
}

/** A hiding place; whoever is there leans out by px, pz to look. */
export interface HidingSpot {
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Who hides here now. */
  user: object | null;
}
