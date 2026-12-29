import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LineOfSight } from '../../src/game/ai/LineOfSight';
import { EventBlockers, sightBlocker } from '../../src/game/world/sightBlockers';

const at = (x: number, y: number, z: number) => ({ x, y, z });
const boxAt = (x: number, z: number, w: number, h: number, d: number, turn = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
  mesh.position.set(x, h / 2, z);
  mesh.rotation.y = turn;
  return mesh;
};
afterEach(() => vi.restoreAllMocks());

describe('the line of sight', () => {
  it('is free without anything registered, also to the very same point', () => {
    const sight = new LineOfSight();
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 10))).toBe(true);
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.7, 0))).toBe(true);
  });

  it('ends at whatever is registered, for as long as it is', () => {
    const sight = new LineOfSight();
    const letGo = sight.block(boxAt(0, 5, 4, 3, 0.2));
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 10))).toBe(false);
    // Beside it, before it, over it.
    expect(sight.clear(at(3, 1.7, 0), at(3, 1.4, 10))).toBe(true);
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 4.5))).toBe(true);
    expect(sight.clear(at(0, 3.5, 0), at(0, 3.5, 10))).toBe(true);
    letGo();
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 10))).toBe(true);
  });

  it('goes by the true shape of something that stands at an angle, and finds what lies in a group', () => {
    const sight = new LineOfSight();
    const group = new THREE.Group();
    group.position.x = 20;
    group.add(boxAt(0, 0, 10, 3, 2, Math.PI / 4));
    sight.block(group);
    expect(sight.clear(at(17, 1.7, -3), at(23, 1.4, 3))).toBe(false);
    // Within the box round it, but past its corner.
    expect(sight.clear(at(16, 1.7, -4), at(17.5, 1.4, -2.5))).toBe(true);
  });

  it('looks from both sides at a thin sheet', () => {
    const sight = new LineOfSight();
    const shape = new THREE.PlaneGeometry(4, 4);
    sight.block(sightBlocker(shape, new THREE.Vector3(4, 4, 0))!);
    expect(sight.clear(at(0, 1.7, -3), at(0, 1.4, 3))).toBe(false);
    expect(sight.clear(at(0, 1.7, 3), at(0, 1.4, -3))).toBe(false);
  });

  it('goes on without something that has no usable shape, and says so once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sight = new LineOfSight();
    const broken = new THREE.Mesh();
    (broken as { geometry: unknown }).geometry = undefined;
    sight.block(broken, new THREE.Mesh(new THREE.BufferGeometry()), boxAt(0, 5, 4, 3, 0.2));
    for (let i = 0; i < 5; i++) expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 10))).toBe(false);
    expect(sight.clear(at(9, 1.7, 0), at(9, 1.4, 10))).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('counts its rays', () => {
    const sight = new LineOfSight();
    sight.clear(at(0, 1, 0), at(0, 1, 5));
    sight.clear(at(0, 1, 0), at(0, 1, 5));
    expect(sight.rays).toBe(2);
  });
});

describe('what blocks the view', () => {
  const kept = (w: number, h: number, d: number, y = h / 2) =>
    sightBlocker(new THREE.BoxGeometry(w, h, d).translate(0, y, 0), new THREE.Vector3(w, h, d)) !== null;

  it('is large and at the height of people', () => {
    expect(kept(8, 2.5, 2.7)).toBe(true);
    expect(kept(3, 2, 0.1)).toBe(true);
    // The coping of a wall.
    expect(kept(5.6, 0.12, 0.34, 1.7)).toBe(true);
    // A pole, a kerb, a table, a roof high up.
    expect(kept(0.2, 4, 0.2)).toBe(false);
    expect(kept(6, 0.3, 2)).toBe(false);
    expect(kept(1.5, 0.8, 1)).toBe(false);
    expect(kept(6, 0.2, 6, 9)).toBe(false);
  });

  it('includes the large things of a random event while they are there', () => {
    let solids = [{ x: 0, z: 5, r: 1.3 }];
    const sight = new LineOfSight();
    sight.block(new EventBlockers(() => solids));
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 10))).toBe(false);
    expect(sight.clear(at(2, 1.7, 0), at(2, 1.4, 10))).toBe(true);
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 3))).toBe(true);
    solids = [{ x: 0, z: 5, r: 0.5 }];
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 10))).toBe(true);
    solids = [];
    expect(sight.clear(at(0, 1.7, 0), at(0, 1.4, 10))).toBe(true);
  });
});
