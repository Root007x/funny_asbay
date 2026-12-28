import type { Speaker } from '../../effects/SpeechBubbles';
import type { Solid } from '../../world/types';
import type { Prop } from '../props/types';
import { defineEvent } from '../types';
import { closest, mouthAt } from './helpers';

const LANE_Z = 2.85;

interface Chicken {
  x: number;
  z: number;
  vx: number;
  vz: number;
  prop: Prop<'chicken'>;
  /** Seconds in the air, or 0 while on the road. */
  air: number;
  phase: number;
  gone: boolean;
}

interface Car {
  x: number;
  prop: Prop<'car'>;
  bumper: Solid;
}

interface State {
  /** 1 toward the right, -1 toward the left. */
  side: number;
  chickens: Chicken[];
  cars: Car[];
  voice: Speaker;
  /** Seconds to the next honk. */
  honk: number;
}

/** Chickens before a very important convoy. */
export const convoy = defineEvent<State>({
  id: 'convoy',
  title: 'ভিআইপি আসতেছে!',
  task: 'Shoo 5 chickens off the road with your broom.',
  limit: 26,
  need: 5,
  setup(e) {
    const { world } = e;
    const side = world.player.x > 0 ? -1 : 1;
    const start = Math.max(-22, Math.min(22, world.player.x + side * 5));
    const chickens = Array.from({ length: 5 }, (_, i): Chicken => {
      let x = 0;
      let z = 0;
      for (let tries = 0; tries < 25; tries++) {
        x = start + side * (i * 2.3 + world.rand());
        z = -1.8 + world.rand() * 7.6;
        if (!world.blocked(x, z)) break;
      }
      const prop = e.prop('chicken', x, z, world.rand() * 6);
      return { x, z, vx: 0, vz: 0, prop, air: 0, phase: world.rand() * 6, gone: false };
    });
    const cars = Array.from({ length: 3 }, (_, i): Car => {
      const x = start - side * (11 + i * 4.3);
      return { x, prop: e.prop('car', x, LANE_Z, side > 0 ? 0 : Math.PI), bumper: e.solid(x, LANE_Z, 1.2) };
    });
    const voice = mouthAt(cars[1].x, 2.6, LANE_Z, 'neta');
    e.say(voice, 'start', 2.4, 'loud');
    return { side, chickens, cars, voice, honk: 1 };
  },
  update(e, dt) {
    const d = e.data;
    const [first] = d.cars;
    const clearRoad = d.chickens
      .filter((c) => !c.air)
      .reduce((least, c) => Math.min(least, (c.x - first.x) * d.side), 99);
    const speed = e.phase === 'won' ? 13 : clearRoad > 3.6 && e.phase !== 'lost' ? 2.4 : 0;
    d.honk -= dt;
    if (speed === 0 && d.honk < 0 && e.live) {
      d.honk = 3.2;
      e.sound('honk');
      e.say(d.voice, 'honk', 1.4);
    }

    d.cars.forEach((car, i) => {
      const { group, body, parts } = car.prop;
      car.x += d.side * speed * dt;
      group.position.x = car.bumper.x = car.x;
      body.position.y = speed ? Math.abs(Math.sin(e.t * 11 + i)) * 0.05 : 0;
      parts.light.rotation.y = e.t * 9;
      parts.light.scale.setScalar(1 + Math.max(0, Math.sin(e.t * 14 + i)) * 0.35);
      parts.flag.rotation.y = Math.sin(e.t * 8 + i) * 0.4;
    });
    d.voice.mouth.x = d.cars[1].x;

    for (const c of d.chickens) {
      const { group, body, parts } = c.prop;
      const flap = (angle: number) =>
        parts.wings.forEach((wing, i) => {
          wing.rotation.z = (i ? -1 : 1) * angle;
        });
      if (c.air) {
        c.air += dt;
        const height = Math.sin(Math.min(1, c.air / 1.3) * Math.PI) * 3 + c.air * 2.4;
        group.position.set(c.x + c.vx * c.air, height, c.z + c.vz * c.air);
        body.rotation.y = c.air * 9;
        flap(0.7 + Math.sin(c.air * 50) * 0.9);
        if (c.air > 1.3 && !c.gone) {
          c.gone = true;
          e.drop(c.prop);
        }
        continue;
      }
      body.rotation.x = Math.sin(e.t * 3 + c.phase) > 0.6 ? 0.8 : 0;
      body.rotation.y = Math.sin(e.t * 1.3 + c.phase) * 1.2;
      flap(Math.max(0, Math.sin(e.t * 9 + c.phase)) * 0.35);
    }
  },
  goal(e) {
    const sitting = e.data.chickens.filter((c) => !c.air);
    const next = closest(sitting, (c) => e.distance(c.x, c.z));
    return next && { x: next.x, z: next.z, act: 'swing' };
  },
  swing(e) {
    const { player } = e.world;
    let said = false;
    for (const c of e.data.chickens) {
      if (c.air || !e.reach(c.x, c.z)) continue;
      const away = Math.atan2(c.x - player.x, c.z - player.z);
      c.air = 0.01;
      c.vx = Math.sin(away) * 6;
      c.vz = Math.cos(away) * 6;
      e.point(c.x, c.z);
      e.sound('cluck');
      e.world.puff(c.x, 0.8, c.z, 9, ['#fffaf0', '#f1dcb4'], 3, 0.15, 0.7, 4);
      if (!said) e.say(mouthAt(c.x, 1.7, c.z, 'chamcha'), 'chicken', 1.5);
      said = true;
    }
  },
  win: (e) => e.say(e.data.voice, 'won', 2.6),
  lose: (e) => e.say(e.data.voice, 'lost', 2.8),
});
