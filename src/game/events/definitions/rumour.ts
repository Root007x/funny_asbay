import type { Point } from '../../core/math';
import type { Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';
import { closest } from './helpers';

/** Seconds a popped truth costs. */
const TRUTH_COST = 3;

interface Balloon extends Point {
  gossip: boolean;
  prop: Prop<'gossip'> | Prop<'truth'>;
  popped: boolean;
  phase: number;
  /** Where it floats now, once it has moved. */
  now: Point | null;
}

interface State {
  middle: Point;
  man: EventActor;
  balloons: Balloon[];
}

const floating = (balloons: Balloon[]) =>
  balloons.flatMap((balloon) => (balloon.popped || !balloon.now ? [] : [{ balloon, ...balloon.now }]));

/** Pop the rumours, spare the truth. */
export const rumour = defineEvent<State>({
  id: 'rumour',
  title: 'গুজবের হাট',
  task: 'Pop 6 red rumours. Leave the green truths alone!',
  limit: 28,
  need: 6,
  setup(e) {
    const { rand } = e.world;
    const middle = e.world.open(4.8, 4);
    const { x, z } = middle;
    e.prop('rumourStall', x, z - 3);
    e.solid(x, z - 3, 1.3);
    const man = e.person('selfie', x + 2.3, z - 2.9, -0.2, 'orate', 'sly');
    e.say(man, 'start', 2.4);
    const balloons = Array.from({ length: 9 }, (_, i): Balloon => {
      const gossip = i % 3 !== 2;
      const angle = (i / 9) * 6.283 + rand() * 0.4;
      const r = gossip ? 3.1 : 1.2;
      return {
        gossip,
        x: x + Math.cos(angle) * r * 1.25,
        z: z + 0.6 + Math.sin(angle) * r * 0.85,
        phase: rand() * 6,
        prop: gossip ? e.prop('gossip', x, z) : e.prop('truth', x, z),
        popped: false,
        now: null,
      };
    });
    return { middle, man, balloons };
  },
  update(e) {
    const { middle, balloons } = e.data;
    // They float out of the stall at first.
    const spread = Math.min(1, e.t / 1.2);
    for (const b of balloons) {
      if (b.popped) continue;
      const now = {
        x: b.x + Math.sin(e.t * 0.9 + b.phase) * 0.7,
        z: b.z + Math.cos(e.t * 0.7 + b.phase) * 0.4,
      };
      b.now = now;
      b.prop.group.position.set(
        middle.x + (now.x - middle.x) * spread,
        0,
        middle.z - 3 + (now.z - middle.z + 3) * spread,
      );
      const { up } = b.prop.parts;
      up.position.y = 1.7 + Math.sin(e.t * 2.2 + b.phase) * 0.22;
      up.rotation.z = Math.sin(e.t * 1.8 + b.phase) * 0.14;
      if (b.gossip) up.scale.setScalar(1 + Math.sin(e.t * 6 + b.phase) * 0.05);
    }
  },
  goal(e) {
    const gossip = floating(e.data.balloons).filter((f) => f.balloon.gossip);
    const next = closest(gossip, (f) => e.distance(f.x, f.z));
    return next && { x: next.x, z: next.z, act: 'swing' };
  },
  /** Only the nearest one pops, so where you stand decides. */
  swing(e) {
    const { man, balloons } = e.data;
    const hit = closest(floating(balloons), (f) => e.distance(f.x, f.z), e.swingReach - 0.4);
    if (!hit) return;
    const { balloon, x, z } = hit;
    balloon.popped = true;
    e.drop(balloon.prop);
    e.sound('burst');
    const colors = balloon.gossip ? ['#ff5a5a', '#ffd23c', '#ffffff'] : ['#5fd08a', '#ffffff'];
    e.world.puff(x, 1.7, z, 14, colors, 4, 0.16, 0.6, 6);
    if (balloon.gossip) {
      e.point(x, z);
      if (e.done % 2) e.say(man, 'pop', 1.6);
    } else {
      e.left = Math.max(1, e.left - TRUTH_COST);
      e.say(man, 'truth', 1.8, 'loud');
      e.sound('wrong');
    }
  },
  win(e) {
    e.say(e.data.man, 'won', 3);
    e.data.man.body.play('weep', 0.1);
  },
  lose: (e) => e.say(e.data.man, 'lost', 2.8),
});
