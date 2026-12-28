import { ball, pill, rbox, type Parts } from '../shapes';

/** An arm: sleeve, forearm and hand. */
export function limb(p: Parts, sleeve: string, skin: string, len: number, r: number): void {
  p.add(pill(r * 1.15, len * 0.4), sleeve, 0, -len * 0.25, 0)
    .add(pill(r * 0.85, len * 0.55), skin, 0, -len * 0.62, 0)
    .add(ball(r * 1.45, 10, 8), skin, 0, -len - 0.03, 0);
}

/** A leg and its shoe. The skin tone is unused while every leg is covered. */
export function leg(p: Parts, cloth: string, _skin: string, len: number, r: number, shoe: string): void {
  p.add(pill(r, Math.max(0.02, len - r * 1.6)), cloth, 0, -len * 0.45, 0).add(
    rbox(r * 2.5, 0.15, 0.42, 0.07),
    shoe,
    0,
    -len + 0.075,
    0.08,
  );
}
