import * as THREE from 'three';
import { FONT_FAMILY } from '../world/fonts';

const made = new Map<string, THREE.SpriteMaterial>();

function paint(canvas: HTMLCanvasElement, name: string, color: string): void {
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = color;
  g.strokeStyle = '#241126';
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 24);
  g.fill();
  g.stroke();
  g.fillStyle = '#241126';
  g.font = `800 40px "${FONT_FAMILY}", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, canvas.width / 2, canvas.height / 2 + 2, canvas.width - 24);
}

/** A name on a small card that always faces the camera. null where nothing can be painted, as in unit tests. */
export function nameTag(name: string, color: string): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  let material = made.get(name);
  if (!material) {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 72;
    paint(canvas, name, color);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    material = new THREE.SpriteMaterial({ map, depthWrite: false });
    made.set(name, material);
    // Once more when the game's own Bengali font has arrived.
    void document.fonts?.load(`800 40px "${FONT_FAMILY}"`, name).then(() => {
      paint(canvas, name, color);
      map.needsUpdate = true;
    });
  }
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.5, 0.34, 1);
  return sprite;
}

/** Frees the cards; they are painted again when next wanted. */
export function disposeNameTags(): void {
  for (const material of made.values()) {
    material.map?.dispose();
    material.dispose();
  }
  made.clear();
}
