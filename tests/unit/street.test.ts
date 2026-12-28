import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Batch } from '../../src/game/world/Batch';
import { box, cable, profile, rbox } from '../../src/game/world/kit/shapes';
import { PREFABS } from '../../src/game/world/kit/prefabs';
import { SURFACE_NAMES } from '../../src/game/world/surfaces';

/** The volume a closed shape encloses: right only when every triangle faces outward. */
function volume(g: THREE.BufferGeometry): number {
  const p = g.attributes.position;
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i);
  let sum = 0;
  for (let i = 0; i < (g.index?.count ?? p.count); i += 3) sum += at(i).dot(at(i + 1).cross(at(i + 2))) / 6;
  return sum;
}

describe('the soft box', () => {
  it('is closed, faces outward, keeps its size and stays light', () => {
    const g = rbox(2, 1, 0.5, 0.1);
    g.computeBoundingBox();
    const { x, y, z } = g.boundingBox!.getSize(new THREE.Vector3());
    expect([x, y, z].map((n) => Number(n.toFixed(3)))).toEqual([2, 1, 0.5]);
    expect(g.index!.count / 3).toBe(44);
    // A little less than the full box, for the edges that were cut.
    expect(volume(g)).toBeGreaterThan(0.93);
    expect(volume(g)).toBeLessThan(1);
  });

  it('takes a radius larger than the box', () => {
    expect(volume(rbox(0.2, 0.2, 0.2, 5))).toBeGreaterThan(0);
  });
});

describe('Batch', () => {
  it('merges shapes and remembers colour and surface of each', () => {
    const batch = new Batch();
    expect(batch.empty).toBe(true);
    batch.add(box(1, 1, 1), '#ff0000', 'plain');
    batch.add(new THREE.IcosahedronGeometry(1), '#00ff00', 'brick');
    const g = batch.build();
    expect(g.attributes.position.count).toBe(24 + 60);
    expect(g.index!.count).toBe(36 + 60);
    const colors = g.attributes.color.array as Uint8Array;
    expect([...colors.slice(0, 4)]).toEqual([255, 0, 0, SURFACE_NAMES.indexOf('plain')]);
    expect([...colors.slice(24 * 4, 24 * 4 + 4)]).toEqual([0, 255, 0, SURFACE_NAMES.indexOf('brick')]);
    expect(Math.max(...(g.index!.array as Uint16Array))).toBe(83);
    expect(batch.empty).toBe(true);
  });
});

describe('the ready-made things', () => {
  it.each(Object.entries(PREFABS))('%s has a sound shape and stays light', (_name, { draw }) => {
    let triangles = 0;
    draw((shape) => {
      triangles += (shape.index?.count ?? shape.attributes.position.count) / 3;
      for (const value of shape.attributes.position.array) expect(Number.isFinite(value)).toBe(true);
    });
    expect(triangles).toBeGreaterThan(0);
    expect(triangles).toBeLessThan(330);
  });

  it('a profile has its thickness across z, and a cable hangs between its ends', () => {
    const g = profile([[0, 0], [1, 0], [1, 1], [0, 1]], 0.6); // prettier-ignore
    g.computeBoundingBox();
    expect(g.boundingBox!.max.z).toBeCloseTo(0.3);
    expect(g.boundingBox!.min.z).toBeCloseTo(-0.3);
    let lowest = 9;
    cable((shape) => {
      shape.computeBoundingBox();
      lowest = shape.boundingBox!.min.y;
    }, [0, 5, 0], [10, 5, 0], 0.5, 0.02, '#000000'); // prettier-ignore
    expect(lowest).toBeCloseTo(4.5, 1);
  });
});
