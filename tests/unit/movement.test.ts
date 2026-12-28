import { describe, expect, it } from 'vitest';
import { tune, TUNING } from '../../src/game/config/tuning';
import type { MoveIntent } from '../../src/game/input/InputController';
import { airTime, fall, jump, markBody, placeBody, run, type PlayerBody } from '../../src/game/player/movement';
import { boxCollider, roundCollider } from '../../src/game/world/collision/colliders';
import { CollisionWorld } from '../../src/game/world/collision/CollisionWorld';
import { choosePose, type PlayerPose } from '../../src/game/player/PlayerAnimation';

const DT = 1 / 60;
const open = new CollisionWorld([]);
const NORTH = Math.PI;

function newBody(yaw = NORTH): PlayerBody {
  const body: PlayerBody = {
    ...{ x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, yaw: 0, pyaw: 0 },
    ...{ vx: 0, vy: 0, vz: 0, speed: 0, grounded: true },
  };
  placeBody(body, { x: 0, z: 0 }, yaw);
  return body;
}
/** As InputController gives it: never longer than 1. */
function wish(x: number, z: number, sprint = false): MoveIntent {
  const length = Math.max(1, Math.hypot(x, z));
  return { x: x / length, z: z / length, sprint };
}
function go(body: PlayerBody, want: MoveIntent, seconds: number, { heading = 0, around = open, dt = DT } = {}) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    markBody(body);
    run(body, want, heading, around, dt);
  }
  return body;
}

describe('running', () => {
  it.each([
    ['forward', 0, -1],
    ['back', 0, 1],
    ['left', -1, 0],
    ['right', 1, 0],
  ])('%s goes that way and looks that way', (_, x, z) => {
    const body = go(newBody(), wish(x, z), 1);
    const length = Math.hypot(body.x, body.z);
    expect(body.x / length).toBeCloseTo(x);
    expect(body.z / length).toBeCloseTo(z);
    expect(Math.sin(body.yaw)).toBeCloseTo(x, 3);
    expect(Math.cos(body.yaw)).toBeCloseTo(z, 3);
  });

  it('is no faster on a diagonal', () => {
    const straight = go(newBody(), wish(1, 0), 2).speed;
    const diagonal = go(newBody(), wish(1, -1), 2).speed;
    expect(straight).toBeCloseTo(tune.walk_speed);
    expect(diagonal).toBeCloseTo(straight);
  });

  it('sprints faster than it walks', () => {
    expect(tune.sprint_speed).toBeGreaterThan(tune.walk_speed);
    expect(go(newBody(), wish(1, 0, true), 2).speed).toBeCloseTo(tune.sprint_speed);
  });

  it('gathers and loses speed smoothly', () => {
    const body = newBody();
    let last = 0;
    for (let i = 0; i < 60; i++) {
      go(body, wish(1, 0), DT);
      expect(body.speed).toBeGreaterThan(last);
      expect(body.speed - last).toBeLessThan(tune.walk_speed * 0.2);
      last = body.speed;
    }
    for (let i = 0; i < 60; i++) {
      go(body, wish(0, 0), DT);
      expect(body.speed).toBeLessThan(last);
      expect(last - body.speed).toBeLessThan(tune.walk_speed * 0.2);
      last = body.speed;
    }
    expect(last).toBeLessThan(0.01);
  });

  it('runs relative to the camera, whichever way it looks', () => {
    for (const heading of [0, 0.7, Math.PI / 2, Math.PI, -2]) {
      const ahead = go(newBody(), wish(0, -1), 1, { heading });
      const length = Math.hypot(ahead.x, ahead.z);
      // A Three.js camera turned by `heading` looks along this.
      expect(ahead.x / length).toBeCloseTo(-Math.sin(heading));
      expect(ahead.z / length).toBeCloseTo(-Math.cos(heading));
      const right = go(newBody(), wish(1, 0), 1, { heading });
      expect(right.x / length).toBeCloseTo(Math.cos(heading));
      expect(right.z / length).toBeCloseTo(-Math.sin(heading));
    }
  });
});

describe('turning', () => {
  it('goes the short way round and never jumps', () => {
    const body = newBody(3);
    let last = body.yaw;
    for (let i = 0; i < 60; i++) {
      // Toward yaw -3: a short turn across the seam at half a circle.
      go(body, wish(Math.sin(-3), Math.cos(-3)), DT);
      expect(body.yaw).toBeGreaterThanOrEqual(last);
      expect(body.yaw - last).toBeLessThan(0.1);
      last = body.yaw;
    }
    expect(body.yaw).toBeCloseTo(-3 + 2 * Math.PI, 3);
  });

  it('keeps looking the same way at rest', () => {
    const body = go(newBody(), wish(1, 0), 1);
    const { yaw } = body;
    expect(go(body, wish(0, 0), 1).yaw).toBe(yaw);
  });
});

describe('walls', () => {
  const wall = new CollisionWorld([boxCollider('wall', 4, 0, 2, 200)]);

  it('stops at a wall and keeps no speed into it', () => {
    const body = go(newBody(), wish(1, 0, true), 2, { around: wall });
    expect(body.x).toBeCloseTo(2.5);
    expect(body.vx).toBeLessThan(0.01);
    expect(body.speed).toBeCloseTo(0);
    // So turning back works at once.
    go(body, wish(-1, 0), DT * 3, { around: wall });
    expect(body.x).toBeLessThan(2.4);
  });

  it('slides along a wall', () => {
    const body = go(newBody(), wish(1, 1), 2, { around: wall });
    expect(body.x).toBeCloseTo(2.5);
    expect(body.speed).toBeCloseTo(tune.walk_speed * Math.SQRT1_2);
  });

  it('goes round something round without getting stuck in it', () => {
    const around = new CollisionWorld([roundCollider('tree', 3, 0.1, 1)]);
    const body = newBody();
    for (let i = 0; i < 180; i++) {
      go(body, wish(1, 0), DT, { around });
      expect(Math.hypot(body.x - 3, body.z - 0.1)).toBeGreaterThan(1.498);
    }
    expect(body.x).toBeGreaterThan(4);
  });
});

describe('jumping', () => {
  const leap = (dt: number) => {
    const body = newBody();
    jump(body);
    let peak = 0;
    let steps = 0;
    do {
      steps++;
      peak = Math.max(peak, body.y);
    } while (!fall(body, open, dt));
    return { body, peak, seconds: steps * dt };
  };

  it.each([30, 60, 144])('reaches the tuned height and lands, at %i steps a second', (rate) => {
    const { body, peak, seconds } = leap(1 / rate);
    expect(peak).toBeGreaterThan(tune.jump_height * 0.97);
    expect(peak).toBeLessThanOrEqual(tune.jump_height + 1e-9);
    expect(Math.abs(seconds - airTime())).toBeLessThanOrEqual(1 / rate);
    expect(body).toMatchObject({ y: 0, vy: 0, grounded: true });
  });

  it('cannot jump in the air', () => {
    const body = newBody();
    expect(jump(body)).toBe(true);
    fall(body, open, DT);
    const { vy } = body;
    expect(jump(body)).toBe(false);
    expect(body.vy).toBe(vy);
  });
});

describe('the ground', () => {
  const table = { top: 0.6 };
  const place = new CollisionWorld(
    [boxCollider('furniture', 5, 0, 4, 4, 0, table.top)],
    [{ x0: -9, x1: -3, z0: -5, z1: 5, y: 0.16 }],
  );
  const step = (body: PlayerBody, want: MoveIntent, seconds: number) => {
    let landings = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      run(body, want, 0, place, DT);
      if (fall(body, place, DT)) landings++;
    }
    return landings;
  };

  it('is walked up and down where it is a step', () => {
    const body = newBody();
    expect(step(body, wish(-1, 0), 0.8)).toBe(0);
    expect(body.y).toBeCloseTo(0.16);
    step(body, wish(1, 0), 0.7);
    expect(body).toMatchObject({ y: 0, grounded: true });
  });

  it('takes a jump to get onto something, and a fall to get off it', () => {
    const body = newBody();
    step(body, wish(1, 0), 1);
    expect(body.x).toBeCloseTo(2.5, 2);
    expect(body.y).toBe(0);
    jump(body);
    expect(step(body, wish(1, 0), 0.35) + step(body, wish(0, 0), 0.6)).toBe(1);
    expect(body).toMatchObject({ y: table.top, grounded: true });
    expect(body.x).toBeGreaterThan(3);
    // Off the other side: it falls, lands once, and is on the street again.
    expect(step(body, wish(1, 0), 1)).toBe(1);
    expect(body).toMatchObject({ y: 0, grounded: true });
    expect(place.depthAt(body.x, body.z, 0.5)).toBe(0);
  });
});

describe('choosePose', () => {
  const pose = (now: PlayerPose, speed: number, wanted: number, grounded = true) =>
    choosePose(now, { speed, grounded }, wanted);

  it('follows what the body does', () => {
    expect(pose('idle', 0, 0)).toBe('idle');
    expect(pose('idle', 2, 8.4)).toBe('run');
    expect(pose('idle', 2, 2.5)).toBe('walk');
    expect(pose('run', 10, tune.sprint_speed)).toBe('sprint');
    expect(pose('sprint', 10, 8.4)).toBe('run');
    expect(pose('run', 8, 8.4, false)).toBe('jump');
    expect(pose('jump', 8, 8.4)).toBe('run');
  });
  it('stands when a wall holds it', () => expect(pose('run', 0.2, 8.4)).toBe('idle'));
  it('keeps the gait while slowing down', () => {
    expect(pose('run', 2, 0)).toBe('run');
    expect(pose('run', 0.9, 0)).toBe('idle');
  });
});

describe('speeding up and slowing down', () => {
  it('are set apart from one another', () => {
    const { player_decel: decel } = TUNING;
    const usual = decel.value;
    /** The speed a quarter of a second after letting go, and after setting off. */
    const speeds = () => {
      const body = newBody();
      go(body, wish(0, -1), 0.25);
      const started = body.speed;
      go(body, wish(0, -1), 2);
      go(body, wish(0, 0), 0.25);
      return { started, stopping: body.speed };
    };
    try {
      const before = speeds();
      decel.value = decel.max;
      const after = speeds();
      expect(after.started).toBeCloseTo(before.started, 6);
      expect(after.stopping).toBeLessThan(before.stopping / 2);
    } finally {
      decel.value = usual;
    }
  });
});
