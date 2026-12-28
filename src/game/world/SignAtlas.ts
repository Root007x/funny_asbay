import * as THREE from 'three';
import { paintSign, type SignLook } from './signPainter';
import { penOf } from './paint';

/** Width and height of a page in pixels. */
const PAGE = 2048;
/** Empty pixels between two signs, so that they do not bleed into each other from afar. */
const GAP = 4;

interface Painted {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  look: SignLook;
}

/**
 * All signs of the street, painted side by side on a few large pictures. So a hundred signs are one or two draw calls,
 * and equal signs share their place.
 */
export class SignAtlas {
  private readonly painted = new Map<string, Painted>();
  private readonly pages: HTMLCanvasElement[] = [];
  private readonly quads: { sign: Painted; corners: THREE.Vector3[]; normal: THREE.Vector3 }[] = [];
  private textures: THREE.CanvasTexture<HTMLCanvasElement>[] = [];
  /** Where the next sign goes: signs of about one height stand in rows. */
  private readonly rows: { page: number; y: number; h: number; x: number }[] = [];
  private bottom = PAGE;

  /** Hangs a sign of w by h units; `place` moves it from the origin, facing +z, to where it belongs. */
  add(look: SignLook, w: number, h: number, place: THREE.Matrix4): void {
    const pixels = look.pixels ?? (h > 1.5 ? 256 : h > 0.42 ? 128 : 96);
    const width = Math.min(PAGE - GAP, Math.round((pixels * w) / h));
    const sign = this.find(look, width, pixels);
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => new THREE.Vector3((a * w) / 2, (b * h) / 2, 0).applyMatrix4(place));
    this.quads.push({ sign, corners, normal: new THREE.Vector3(0, 0, 1).transformDirection(place) });
  }

  /** One mesh for each page. */
  finish(): THREE.Mesh[] {
    this.textures = this.pages.map((canvas) => {
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    });
    this.repaint();
    return this.textures.map((map, page) => {
      const mine = this.quads.filter((q) => q.sign.page === page);
      const geometry = new THREE.BufferGeometry();
      const array = (each: (q: (typeof mine)[number]) => number[], size: number) =>
        new THREE.Float32BufferAttribute(mine.flatMap(each), size);
      geometry.setAttribute(
        'position',
        array((q) => q.corners.flatMap((c) => c.toArray()), 3),
      );
      geometry.setAttribute(
        'normal',
        array((q) => q.corners.flatMap(() => q.normal.toArray()), 3),
      );
      geometry.setAttribute(
        'uv',
        array(({ sign: { x, y, w, h } }) => {
          const [u0, u1, v0, v1] = [x / PAGE, (x + w) / PAGE, 1 - (y + h) / PAGE, 1 - y / PAGE];
          return [u0, v0, u1, v0, u1, v1, u0, v1];
        }, 2),
      );
      geometry.setIndex(mine.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((c) => i * 4 + c)));
      return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5 }));
    });
  }

  /** Paints every sign again, once the game's own Bengali letters are here. */
  repaint(): void {
    for (const { page, x, y, w, h, look } of this.painted.values()) {
      const pen = penOf(this.pages[page]);
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      pen.clearRect(0, 0, w, h);
      paintSign(pen, w, h, look);
      pen.restore();
    }
    for (const texture of this.textures) texture.needsUpdate = true;
  }

  private find(look: SignLook, w: number, h: number): Painted {
    const key = JSON.stringify([look, w, h]);
    const known = this.painted.get(key);
    if (known) return known;
    let row = this.rows.find((r) => r.h === h && r.x + w <= PAGE);
    if (!row) {
      if (this.bottom + h > PAGE) {
        const page = document.createElement('canvas');
        page.width = page.height = PAGE;
        this.pages.push(page);
        this.bottom = 0;
      }
      row = { page: this.pages.length - 1, y: this.bottom, h, x: 0 };
      this.rows.push(row);
      this.bottom += h + GAP;
    }
    const sign = { page: row.page, x: row.x, y: row.y, w, h, look };
    row.x += w + GAP;
    this.painted.set(key, sign);
    return sign;
  }
}
