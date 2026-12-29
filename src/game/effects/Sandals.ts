import * as THREE from 'three';
import { Parts, pill, rbox } from '../characters/shapes';
import { skinMat } from '../characters/materials';
import type { Rng } from '../core/random';

const COUNT = 10;
const LIFE = 1.6;
const GRAVITY = 16;

interface Sandal {
  mesh: THREE.Mesh;
  life: number;
  velocity: THREE.Vector3;
  spin: number;
}

/** The sandals that come off whoever is knocked down. Decoration only. */
export class Sandals {
  private readonly pool: Sandal[] = [];
  private next = 0;

  constructor(
    scene: THREE.Scene,
    private readonly rand: Rng,
  ) {
    const shape = new Parts()
      .add(rbox(0.26, 0.07, 0.52, 0.035), '#2f7fd0')
      .add(pill(0.025, 0.2, 6), '#d9343f', 0.05, 0.06, 0.1, { rx: Math.PI / 2, ry: -0.5 })
      .add(pill(0.025, 0.2, 6), '#d9343f', -0.05, 0.06, 0.1, { rx: Math.PI / 2, ry: 0.5 })
      .build();
    for (let i = 0; i < COUNT; i++) {
      const mesh = new THREE.Mesh(shape, skinMat);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({ mesh, life: 0, velocity: new THREE.Vector3(), spin: 0 });
    }
  }

  /** Two fly off somebody at x, z. */
  fly(x: number, z: number): void {
    for (let i = 0; i < 2; i++) {
      const s = this.pool[this.next++ % COUNT];
      const way = this.rand() * Math.PI * 2;
      const speed = 2.5 + this.rand() * 3;
      s.velocity.set(Math.sin(way) * speed, 7 + this.rand() * 3, Math.cos(way) * speed);
      s.spin = 8 + this.rand() * 10;
      s.life = LIFE;
      s.mesh.position.set(x, 0.3, z);
      s.mesh.visible = true;
    }
  }

  /** One thrown from one point to another, which it reaches after so many seconds. */
  toss(from: THREE.Vector3, to: THREE.Vector3, seconds: number): void {
    const s = this.pool[this.next++ % COUNT];
    s.mesh.position.copy(from);
    s.velocity.subVectors(to, from).divideScalar(seconds);
    s.velocity.y += (GRAVITY * seconds) / 2;
    s.spin = 16;
    s.life = seconds;
    s.mesh.visible = true;
  }

  step(dt: number): void {
    for (const s of this.pool) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.velocity.y -= GRAVITY * dt;
      s.mesh.position.addScaledVector(s.velocity, dt);
      s.mesh.rotation.x += s.spin * dt;
      s.mesh.rotation.z += s.spin * 0.6 * dt;
      if (s.mesh.position.y < 0.05) {
        s.mesh.position.y = 0.05;
        s.velocity.set(0, 0, 0);
        s.spin = 0;
      }
      s.mesh.visible = s.life > 0;
    }
  }

  clear(): void {
    for (const s of this.pool) {
      s.life = 0;
      s.mesh.visible = false;
    }
  }
}
