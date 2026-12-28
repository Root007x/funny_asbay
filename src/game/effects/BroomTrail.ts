import * as THREE from 'three';
import { lerp } from '../core/math';

/** The most places the trail remembers. */
const PLACES = 32;
/** Seconds until a place has faded. */
const FADE = 0.2;
/** Where the trail begins and ends along the broom, in its own units. */
const INNER = 0.55;
const OUTER = 1.5;
/** Two triangles between each place and the next. */
const CORNERS = [0, 1, 2, 2, 1, 3] as const;

interface Place {
  /** Seconds into the attack. */
  at: number;
  inner: THREE.Vector3;
  outer: THREE.Vector3;
}

/** The streak a broom leaves when it swings like a bat, along the very way it went. Looks only. */
export class BroomTrail {
  private readonly places: Place[] = Array.from({ length: PLACES }, () => ({
    at: 0,
    inner: new THREE.Vector3(),
    outer: new THREE.Vector3(),
  }));
  /** How many places hold something; the newest comes first. */
  private count = 0;
  private readonly position = new THREE.BufferAttribute(new Float32Array(PLACES * 2 * 3), 3);
  private readonly color = new THREE.BufferAttribute(new Float32Array(PLACES * 2 * 4), 4);
  private readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.BufferGeometry();
    this.position.setUsage(THREE.DynamicDrawUsage);
    this.color.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('color', this.color);
    geometry.setIndex(Array.from({ length: PLACES - 1 }, (_, i) => CORNERS.map((c) => i * 2 + c)).flat());
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    // It moves without its bounds being worked out again.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Call once the broom is where it will be drawn. seconds: into the attack, or negative without one. */
  draw(broom: THREE.Object3D | null, seconds: number, power: number): void {
    if (!broom || seconds < 0) {
      this.count = 0;
      this.mesh.visible = false;
      return;
    }
    // A new attack, or the same moment drawn again.
    if (this.count && seconds < this.places[0].at) this.count = 0;
    if (!this.count || seconds > this.places[0].at) this.remember(broom, seconds);
    while (this.count && seconds - this.places[this.count - 1].at > FADE) this.count--;

    const { places, position, color, count } = this;
    for (let i = 0; i < count; i++) {
      const { at, inner, outer } = places[i];
      const strength = (1 - (seconds - at) / FADE) * lerp(0.45, 1, power);
      position.setXYZ(i * 2, inner.x, inner.y, inner.z);
      position.setXYZ(i * 2 + 1, outer.x, outer.y, outer.z);
      color.setXYZW(i * 2, 1, 0.55, 0.05, 0.15 * strength);
      color.setXYZW(i * 2 + 1, 1, 0.8, 0.15, strength);
    }
    position.needsUpdate = color.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, Math.max(0, count - 1) * CORNERS.length);
    this.mesh.visible = count > 1;
  }

  private remember(broom: THREE.Object3D, seconds: number): void {
    // The oldest place becomes the newest, so nothing is made anew.
    const place = this.places.pop()!;
    broom.updateWorldMatrix(true, false);
    place.at = seconds;
    broom.localToWorld(place.inner.set(0, INNER, 0));
    broom.localToWorld(place.outer.set(0, OUTER, 0));
    this.places.unshift(place);
    this.count = Math.min(PLACES, this.count + 1);
  }
}
