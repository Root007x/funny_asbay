import { describe, expect, it } from 'vitest';
import { tune } from '../../src/game/config/tuning';
import { CameraRig } from '../../src/game/core/CameraRig';
import type { Stage } from '../../src/game/core/Stage';
import {
  clearDistance,
  gatherAround,
  keepOutside,
  withoutInnerBoxes,
  type ViewBlockers,
  type ViewBox,
} from '../../src/game/world/viewBlockers';

const DT = 1 / 60;
const DEGREES = 180 / Math.PI;
const open: ViewBlockers = { boxes: [], solids: [] };
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): ViewBox => ({
  ...{ x0, x1, y0, y1, z0, z1 },
});
/** Too high to look over. */
const tallWall = (z: number): ViewBlockers => ({ boxes: [box(-50, 50, 0, 40, z, z + 1)], solids: [] });

/** Where the lens is and what it looks at, as drawn. */
function drawn(rig: CameraRig, alpha = 1, shake = 0) {
  const at = { x: 0, y: 0, z: 0 };
  const to = { x: 0, y: 0, z: 0 };
  const setter = (point: typeof at) => (x: number, y: number, z: number) => void Object.assign(point, { x, y, z });
  const stage = {
    camera: { position: { set: setter(at) }, lookAt: setter(to) },
    sun: { target: { position: { set: () => undefined } } },
    setLens: () => undefined,
  };
  rig.draw(stage as unknown as Stage, alpha, 1, shake);
  const flat = Math.hypot(at.x - to.x, at.z - to.z);
  return { at, to, tilt: Math.atan2(at.y - to.y, flat) * DEGREES, distance: Math.hypot(flat, at.y - to.y) };
}
function rigAt(x = 0, z = 0) {
  const rig = new CameraRig();
  const player = { x, y: 0, z };
  rig.snapTo(player, 1);
  return { rig, player };
}

describe('the camera rig', () => {
  it('stands behind and above a player who stands still, and does not move', () => {
    const { rig, player } = rigAt(3, 4);
    const start = drawn(rig);
    expect(start.at.x).toBeCloseTo(3);
    expect(start.at.y).toBeCloseTo(tune.cam_height);
    expect(start.at.z).toBeGreaterThan(4 + 8);
    expect(start.distance).toBeCloseTo(tune.cam_distance);
    for (let i = 0; i < 120; i++) rig.step(player, open, 1, DT);
    const end = drawn(rig);
    for (const axis of ['x', 'y', 'z'] as const) expect(end.at[axis]).toBeCloseTo(start.at[axis], 6);
  });

  it.each([
    ['walking', 8.4],
    ['sprinting', 10.6],
  ])('follows %s smoothly from the same angle', (_, speed) => {
    const { rig, player } = rigAt();
    let before = drawn(rig).at;
    let last = 0;
    for (let i = 0; i < 180; i++) {
      player.x += speed * DT;
      rig.step(player, open, 1, DT);
      const { at, tilt, distance } = drawn(rig);
      const move = Math.hypot(at.x - before.x, at.y - before.y, at.z - before.z);
      // It never moves faster than the player, nor back, nor in jerks.
      expect(move).toBeLessThanOrEqual(speed * DT + 1e-6);
      expect(move).toBeGreaterThanOrEqual(last - 1e-6);
      expect(distance).toBeCloseTo(tune.cam_distance, 3);
      expect(tilt).toBeCloseTo(drawn(rigAt().rig).tilt, 3);
      last = move;
      before = at;
    }
    expect(player.x - before.x).toBeLessThan(1.2);
  });

  it('gives the same picture for the same time, however long the steps are', () => {
    const [a, b] = [rigAt(), rigAt()];
    a.player.x = b.player.x = 5;
    a.rig.turn({ x: 200, y: 50 });
    b.rig.turn({ x: 200, y: 50 });
    for (let i = 0; i < 30; i++) a.rig.step(a.player, open, 1, 1 / 60);
    for (let i = 0; i < 60; i++) b.rig.step(b.player, open, 1, 1 / 120);
    for (const axis of ['x', 'y', 'z'] as const) expect(drawn(a.rig).at[axis]).toBeCloseTo(drawn(b.rig).at[axis], 1);
  });

  it('turns by as many degrees as were dragged, gently', () => {
    const { rig, player } = rigAt();
    rig.turn({ x: 100, y: 0 });
    rig.step(player, open, 1, DT);
    const wanted = (-100 * tune.cam_turn_speed) / DEGREES;
    expect(rig.heading / wanted).toBeGreaterThan(0.1);
    expect(rig.heading / wanted).toBeLessThan(0.5);
    for (let i = 0; i < 60; i++) rig.step(player, open, 1, DT);
    expect(rig.heading).toBeCloseTo(wanted, 4);
    // It looks to the right now, along +x, so it stands to the left.
    expect(drawn(rig).at.x).toBeLessThan(-3);
  });

  it('stops at the lowest and the highest tilt, and comes back at once', () => {
    const { rig, player } = rigAt();
    const settle = () => {
      for (let i = 0; i < 90; i++) rig.step(player, open, 1, DT);
      return drawn(rig).tilt;
    };
    rig.turn({ x: 0, y: 5000 });
    expect(settle()).toBeCloseTo(tune.cam_tilt_max, 1);
    rig.turn({ x: 0, y: -10 / tune.cam_tilt_speed });
    expect(settle()).toBeCloseTo(tune.cam_tilt_max - 10, 1);
    rig.turn({ x: 0, y: -5000 });
    expect(settle()).toBeCloseTo(tune.cam_tilt_min, 1);
  });

  it('comes closer in front of a wall, and goes back out gently', () => {
    const { rig, player } = rigAt();
    const wall = tallWall(6);
    let nearest = 99;
    for (let i = 0; i < 90; i++) {
      rig.step(player, wall, 1, DT);
      // The lens starts beyond this wall, as if the wall had come up between them.
      if (i > 45) nearest = Math.min(nearest, 6 - drawn(rig).at.z);
    }
    expect(nearest).toBeGreaterThan(tune.cam_clearance * 0.9);
    const near = drawn(rig).distance;
    expect(near).toBeLessThan(tune.cam_distance - 2);

    let before = near;
    for (let i = 0; i < 240; i++) {
      rig.step(player, open, 1, DT);
      const { distance } = drawn(rig);
      expect(distance).toBeGreaterThanOrEqual(before - 0.02);
      expect(distance - before).toBeLessThan(0.3);
      before = distance;
    }
    expect(before).toBeCloseTo(tune.cam_distance, 1);
  });

  it('rises over a house when there is no room between it and the player', () => {
    const { rig, player } = rigAt();
    const house: ViewBlockers = { boxes: [box(-4, 4, 0, 2.9, 0.5, 8)], solids: [] };
    for (let i = 0; i < 90; i++) rig.step(player, house, 1, DT);
    const { at, distance } = drawn(rig);
    expect(at.y).toBeGreaterThan(6);
    expect(distance).toBeGreaterThan(tune.cam_room - 0.5);
  });

  it('shakes without tilting the horizon or turning', () => {
    const { rig } = rigAt();
    const [still, shaken] = [drawn(rig), drawn(rig, 1, 0.5)];
    expect(shaken.at).not.toEqual(still.at);
    for (const axis of ['x', 'y', 'z'] as const)
      expect(shaken.at[axis] - shaken.to[axis]).toBeCloseTo(still.at[axis] - still.to[axis], 6);
  });
});

describe('what blocks the view', () => {
  const block = box(-1, 1, 0, 2, 4, 6);

  it('measures how far the way is clear', () => {
    const far = (blockers: ViewBlockers, y = 1) => clearDistance(blockers, 0, y, 0, 0, 0, 1, 10, 0.5);
    expect(far(open)).toBe(10);
    expect(far({ boxes: [block], solids: [] })).toBeCloseTo(3.5);
    expect(far({ boxes: [block], solids: [] }, 3)).toBe(10);
    expect(far({ boxes: [], solids: [{ x: 0, z: 5, r: 1 }] })).toBeCloseTo(3.5);
    // A bin does not fill the view.
    expect(far({ boxes: [], solids: [{ x: 0, z: 5, r: 0.5 }] })).toBe(10);
  });

  it('keeps a lens out through the side it came from', () => {
    const blockers = { boxes: [block], solids: [] };
    const over = { x: 0, y: 1.8, z: 5 };
    expect(keepOutside(blockers, { x: 0, y: 3, z: 5 }, over, 0.3)).toBe(false);
    expect(over.y).toBeCloseTo(2.3);
    const front = { x: 0, y: 1, z: 4.2 };
    expect(keepOutside(blockers, { x: 0, y: 1, z: 3 }, front, 0.3)).toBe(true);
    expect(front.z).toBeCloseTo(3.7);
    const free = { x: 3, y: 1, z: 5 };
    expect(keepOutside(blockers, free, free, 0.3)).toBe(false);
    expect(free).toEqual({ x: 3, y: 1, z: 5 });
  });

  it('leaves out what is far away and the roof one stands under', () => {
    const roof = box(-2, 2, 2.1, 2.4, -2, 2);
    const near: ViewBox[] = [];
    gatherAround([roof, block, box(50, 52, 0, 5, 0, 2)], near, 0, 0, 12, 0.4);
    expect(near).toEqual([block]);
  });

  it('drops doors and windows that lie within a wall', () => {
    const wall = box(0, 5, 0, 3, 0, 5);
    const other = box(8, 9, 0, 3, 0, 5);
    expect(withoutInnerBoxes([box(1, 2, 0, 2, 4.9, 5.05), other, wall])).toEqual([wall, other]);
  });
});
