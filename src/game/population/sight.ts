import { tune } from '../config/tuning';
import type { Point } from '../core/math';

/** Half of what the lens takes in from side to side, on a screen of 21:9; on others there is a little to spare. */
const HALF_VIEW = (52 * Math.PI) / 180;

/**
 * Whether a place is ahead of the camera, so that somebody who appears or vanishes there might be seen. Walls are not
 * looked at. heading: where the camera looks, as in CameraRig; 0 is along -z.
 */
export function inSight(player: Point, heading: number, at: Point): boolean {
  const [aheadX, aheadZ] = [-Math.sin(heading), -Math.cos(heading)];
  const dx = at.x - player.x + aheadX * tune.cam_distance;
  const dz = at.z - player.z + aheadZ * tune.cam_distance;
  return dx * aheadX + dz * aheadZ > Math.hypot(dx, dz) * Math.cos(HALF_VIEW);
}
