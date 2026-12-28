import type { Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';

/** Seconds the bar takes to go up and down once, and how long of that it is up. */
const CYCLE = 3.6;
const UP_SECONDS = 2.1;

interface State {
  x: number;
  z: number;
  gate: Prop<'gate'>;
  man: EventActor;
  /** How far up the bar is, 0 to 1. */
  lift: number;
  wasUp: boolean | null;
  /** Seconds before the bar may bonk again. */
  bonk: number;
  /** The side of the gate the player is on, or 0 before the first look. */
  side: number;
  /** Clear of the bar since the last pass, so a wiggle on the line is one pass. */
  ready: boolean;
}

/** A stuck barrier with a mind of its own: run through while it is up. */
export const gate = defineEvent<State>({
  id: 'gate',
  title: 'বেনাপোল গেট সমস্যা',
  task: 'Run through the gate 3 times while the bar is UP.',
  limit: 28,
  need: 3,
  setup(e) {
    const at = e.world.open(4.4, 4.6);
    const { x } = at;
    const z = at.z + 0.6;
    const prop = e.prop('gate', x, z);
    e.solid(x, z - 2.7, 0.5);
    e.solid(x, z - 4.2, 1.0);
    const man = e.person('guard', x + 1.7, z - 2.9, 0.2, 'salute', 'calm');
    e.person('chakhor', x - 2.4, z + 3.0, 1.6, 'sip', 'innocent');
    e.person('neta', x - 3.9, z + 3.1, 1.6, 'whistle', 'innocent');
    e.say(man, 'start', 2.4);
    return { x, z, gate: prop, man, lift: 0, wasUp: null, bonk: 0, side: 0, ready: false };
  },
  update(e, dt) {
    const d = e.data;
    const { player } = e.world;
    const up = e.t % CYCLE < UP_SECONDS;
    if (up !== d.wasUp) {
      d.wasUp = up;
      e.sound('creak');
    }
    d.lift += ((up ? 1 : 0) - d.lift) * Math.min(1, dt * (up ? 6 : 9));
    d.gate.parts.bar.rotation.x = -d.lift * 1.25 + Math.sin(e.t * 30) * 0.03 * (up ? 1 : 0.3);
    d.bonk = Math.max(0, d.bonk - dt);
    if (Math.abs(player.x - d.x) > 1.8) d.ready = true;

    const side = Math.sign(player.x - d.x) || 1;
    const inside = player.z > d.z - 2.5 && player.z < d.z + 2.9;
    if (d.side && side !== d.side && inside && e.live) {
      if (d.lift > 0.45) {
        if (d.ready) {
          d.ready = false;
          e.point(d.x, d.z);
          e.sound('pass');
          if (e.done < 3) e.say(d.man, 'pass', 1.4);
        }
      } else if (!d.bonk) {
        d.bonk = 0.8;
        e.sound('bonk');
        e.say(d.man, 'closed', 1.6, 'loud');
        d.man.body.overlay('shock', 0.6);
        e.world.puff(d.x, 1.4, player.z, 7, ['#ffd23c', '#ffffff'], 3, 0.14, 0.5, 6);
      }
    }
    d.side = side;
  },
  /** Through, then clear of the bar, then back. */
  goal(e) {
    const { x, z, ready } = e.data;
    const { player } = e.world;
    const side = Math.sign(player.x - x) || 1;
    const goThrough = ready && Math.abs(player.z - z) < 2.2;
    return { x: x + (goThrough ? -side : side) * 2.4, z: z + 0.3, act: 'go' };
  },
  win: (e) => e.say(e.data.man, 'won', 3),
  lose: (e) => e.say(e.data.man, 'lost', 2.8),
});
