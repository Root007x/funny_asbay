import * as THREE from 'three';
import { mulberry } from '../core/random';
import { penOf } from './paint';

/** The colour the far end of every street fades into. The sky has it at the horizon. */
export const HAZE = '#f3dfc0';
/** Inside the reach of the camera, wherever that is. */
const RADIUS = 115;

/** Paints a warm late morning: haze low down, deep blue above, heaps of cloud with lit tops. */
function paintSky(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const [w, h] = [(canvas.width = 1024), (canvas.height = 512)];
  const c = penOf(canvas);
  const air = c.createLinearGradient(0, 0, 0, h);
  air.addColorStop(0, '#3f93c9');
  air.addColorStop(0.24, '#74b9dc');
  air.addColorStop(0.4, '#bcdde2');
  air.addColorStop(0.485, HAZE);
  air.addColorStop(1, HAZE);
  c.fillStyle = air;
  c.fillRect(0, 0, w, h);

  const rand = mulberry(12);
  const puff = (x: number, y: number, r: number, color: string, strength: number) => {
    // Drawn twice at the seam, so that the sky closes.
    for (const at of [x, x - w, x + w]) {
      if (at < -r || at > w + r) continue;
      const soft = c.createRadialGradient(at, y, 0, at, y, r);
      soft.addColorStop(0, color + strength.toString(16).padStart(2, '0'));
      soft.addColorStop(
        0.55,
        color +
          Math.round(strength * 0.6)
            .toString(16)
            .padStart(2, '0'),
      );
      soft.addColorStop(1, `${color}00`);
      c.fillStyle = soft;
      c.fillRect(at - r, y - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 15; i++) {
    const [x, y] = [(i / 15) * w + rand() * 50, h * (0.2 + rand() * 0.19)];
    const size = 16 + rand() * 24 * (1.5 - y / (h * 0.4));
    for (const [color, dy, strength] of [
      ['#cfc3c4', 0.34, 120],
      ['#fff6e6', 0, 190],
      ['#ffffff', -0.26, 220],
    ] as const)
      for (let k = 0; k < 9; k++) {
        const along = (k - 4) / 4;
        const r = size * (1.05 - Math.abs(along) * 0.6) * (0.8 + rand() * 0.4);
        puff(x + along * size * 2.3, y + dy * size - r * 0.25, r, color, strength);
      }
  }
  return canvas;
}

/** The sky as a dome that goes with the camera. */
export function createSky(): THREE.Mesh {
  const map = new THREE.CanvasTexture(paintSky());
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 20), material);
  // Behind everything, whatever the order.
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  sky.onBeforeRender = (_renderer, _scene, camera) => {
    sky.matrixWorld.setPosition(camera.matrixWorld.elements[12], 0, camera.matrixWorld.elements[14]);
    sky.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sky.matrixWorld);
  };
  return sky;
}
