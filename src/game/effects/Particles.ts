import * as THREE from 'three';
import type { Rng } from '../core/random';

export const DUST = ['#f1dcb4', '#e3c796', '#fff1d2'] as const;
export const STARS = ['#ffd23c', '#ff5a8a', '#35c4c9', '#ffffff'] as const;

const COUNT = 140;

interface Bit {
  life: number;
  max: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  gravity: number;
}

/** Puffs, dust and stars, all in one instanced mesh. The oldest bit makes room for the newest. */
export class Particles {
  /** The next bit to use. */
  cursor = 0;

  private readonly mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({ flatShading: true }),
    COUNT,
  );
  private readonly bits: Bit[] = [];
  private readonly color = new THREE.Color();
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly place = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private readonly rand: Rng,
  ) {
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    for (let i = 0; i < COUNT; i++) {
      this.bits.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, gravity: 0 });
      this.mesh.setColorAt(i, this.color.set('#ffffff'));
    }
  }

  puff(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: readonly string[],
    speed: number,
    size: number,
    life: number,
    gravity = 0,
  ): void {
    const { rand } = this;
    for (let i = 0; i < count; i++) {
      const angle = rand() * 6.28;
      const push = speed * (0.4 + rand());
      const bit = this.bits[this.cursor];
      Object.assign(bit, {
        x,
        y,
        z,
        vx: Math.cos(angle) * push,
        vz: Math.sin(angle) * push,
        vy: speed * (0.3 + rand() * 0.9),
        size: size * (0.6 + rand() * 0.7),
        life: life * (0.7 + rand() * 0.5),
        gravity,
      });
      bit.max = bit.life;
      this.mesh.setColorAt(this.cursor, this.color.set(colors[Math.floor(rand() * colors.length)]));
      this.cursor = (this.cursor + 1) % COUNT;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  step(dt: number): void {
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt;
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt;
      b.y = Math.max(0.05, b.y + b.vy * dt);
      b.z += b.vz * dt;
      b.vx *= 0.97;
      b.vz *= 0.97;
    }
  }

  draw(): void {
    this.bits.forEach((b, i) => {
      const size = b.life > 0 ? b.size * Math.sin(Math.min(1, b.life / b.max) * Math.PI * 0.9 + 0.1) : 0;
      this.turn.setFromEuler(this.euler.set(b.life * 4, b.life * 5 + i, 0));
      this.place.set(b.x, b.y, b.z);
      this.scale.setScalar(Math.max(0.0001, size));
      this.mesh.setMatrixAt(i, this.matrix.compose(this.place, this.turn, this.scale));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    for (const b of this.bits) b.life = 0;
  }
}
