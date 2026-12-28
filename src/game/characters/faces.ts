/** Eye size, pupil size, mouth width and height, brow lift and brow tilt. */
export type Face = readonly [eye: number, pupil: number, mouthW: number, mouthH: number, lift: number, tilt: number];

export const FACES = {
  calm: [1, 1, 0.8, 0.22, 0, 0],
  sly: [0.8, 1.15, 0.7, 0.2, -0.02, 0.35],
  shock: [1.55, 0.55, 1.1, 1.5, 0.22, -0.3],
  scared: [1.35, 0.7, 1.35, 1.15, 0.14, -0.55],
  innocent: [1.12, 1.35, 0.35, 0.4, 0.16, -0.2],
  dizzy: [1.45, 0.45, 1.2, 1.3, 0.1, -0.6],
  angry: [1.05, 0.95, 1.1, 0.55, -0.05, 0.5],
  happy: [1.1, 1.2, 1.5, 0.95, 0.1, -0.05],
} satisfies Record<string, Face>;

export type Mood = keyof typeof FACES;
