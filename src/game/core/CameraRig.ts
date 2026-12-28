import { tune } from '../config/tuning';
import { clamp, lerp, markPrevious, type Moving } from './math';
import type { Stage } from './Stage';

interface Followed extends Moving {
  vx: number;
  vz: number;
}

/** Follows the player from behind and above, looking a little ahead. */
export class CameraRig implements Moving {
  x = 0;
  z = 0;
  px = 0;
  pz = 0;
  /** The yaw the camera looks along; the player runs relative to it. It never turns yet: 0 looks along -z. */
  heading = 0;

  snapTo(target: Moving): void {
    this.x = this.px = target.x;
    this.z = this.pz = target.z;
  }

  step(target: Followed, dt: number): void {
    const k = 1 - Math.exp(-7.5 * dt);
    markPrevious(this);
    this.x += (target.x + target.vx * 0.22 - this.x) * k;
    this.z += (target.z + target.vz * 0.14 - this.z) * k;
  }

  draw({ camera, sun, wide }: Stage, alpha: number, time: number, shake: number): void {
    const x = clamp(lerp(this.px, this.x, alpha), -31, 31);
    const z = clamp(lerp(this.pz, this.z, alpha), -18, 14.5);
    const force = shake * 0.9;
    const jx = Math.sin(time * 91) * force;
    const jy = Math.cos(time * 77) * force;
    camera.position.set(x + jx, tune.cam_height * wide + jy, z + tune.cam_back * wide);
    camera.lookAt(x + jx * 0.5, 0.6, z - 1.4);
    sun.target.position.set(x, 0, z - 2);
  }
}
