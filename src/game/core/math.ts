export const TAU = Math.PI * 2;

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export interface Point {
  x: number;
  z: number;
}

/** Something that moves in fixed steps and is drawn between its last two places. */
export interface Moving extends Point {
  px: number;
  pz: number;
}

/** Remembers the current place as the previous one; call at the start of a step. */
export function markPrevious(o: Moving): void {
  o.px = o.x;
  o.pz = o.z;
}

/** Between two angles, the short way round. */
export function lerpAngle(a: number, b: number, k: number): number {
  let d = (b - a + Math.PI) % TAU;
  if (d < 0) d += TAU;
  return a + (d - Math.PI) * k;
}

/** Eases a yaw toward an angle the short way round, at the same pace on any frame rate. */
export function turnToward(o: { yaw: number }, angle: number, rate: number, dt: number): void {
  let d = (angle - o.yaw + Math.PI) % TAU;
  if (d < 0) d += TAU;
  o.yaw += (d - Math.PI) * (1 - Math.exp(-rate * dt));
}

/** A whole number in Bengali digits. */
export const toBengali = (n: number): string => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
