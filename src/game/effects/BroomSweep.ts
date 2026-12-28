import * as THREE from 'three';
import { tune } from '../config/tuning';

/** The broom's sweep: a fading ring round the player. */
export class BroomSweep {
  private readonly material = new THREE.MeshBasicMaterial({
    color: '#fff3c4',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private readonly mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40, 1, 0, Math.PI * 1.7), this.material);

  constructor(scene: THREE.Scene) {
    this.mesh.rotation.order = 'YXZ';
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** seconds: how long the swing has lasted, or a negative number when there is none. */
  draw(x: number, y: number, z: number, yaw: number, seconds: number): void {
    const part = seconds >= 0 ? seconds / tune.swing_time : -1;
    this.mesh.visible = part >= 0;
    if (part < 0) return;
    this.mesh.position.set(x, y + 1, z);
    this.mesh.scale.setScalar(tune.tag_radius * (0.7 + part * 0.35));
    this.mesh.rotation.y = yaw - part * 6.5;
    this.material.opacity = 0.75 * (1 - part);
  }
}
