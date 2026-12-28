export interface GameScene {
  enter(): void;
  update(dt: number): void;
  /** Points the camera and the sun. alpha: how far the frame lies between two steps. */
  aimCamera(alpha: number): void;
  /** Draws what only this scene has, after everything else. */
  drawExtras?(): void;
}
