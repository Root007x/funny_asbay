import type { Speaker } from '../../effects/SpeechBubbles';
import type { Prop } from '../props/types';
import { defineEvent } from '../types';
import { mouthAt } from './helpers';

/** Units a second: slower than the player. */
const HOP_SPEED = 3.6;
const DODGES = [0, 0.7, -0.7, 1.4, -1.4];

interface State {
  x: number;
  z: number;
  phone: Prop<'phone'>;
  voice: Speaker;
  /** Seconds of silence left after an answer. */
  quiet: number;
  /** Seconds to the next ring. */
  ring: number;
}

/** A phone that rings, hops and does not want to be answered. */
export const leaderCall = defineEvent<State>({
  id: 'leaderCall',
  title: 'নেতা কল দিছে!',
  task: 'Catch the phone and hit it to answer. 3 calls!',
  limit: 26,
  need: 3,
  setup(e) {
    const { x, z } = e.world.open(1.6, 1.6);
    const phone = e.prop('phone', x, z);
    const voice = mouthAt(x, 2.9, z, 'neta');
    e.say(voice, 'start', 2.4, 'loud');
    return { x, z, phone, voice, quiet: 0, ring: 1 };
  },
  update(e, dt) {
    const d = e.data;
    const { body, parts, group } = d.phone;
    const { player, blocked } = e.world;
    const near = e.distance(d.x, d.z) < 5.5;
    d.quiet -= dt;
    d.ring -= dt;
    const ringing = d.quiet <= 0;
    if (ringing && d.ring < 0) {
      d.ring = 1.5;
      if (e.live) e.sound('ring');
    }
    body.position.y = ringing ? Math.abs(Math.sin(e.t * 9)) * 0.5 : 0;
    body.rotation.z = ringing ? Math.sin(e.t * 45) * 0.12 * (d.ring > 0.9 ? 1 : 0.25) : -0.2;
    const blink = Math.floor(e.t * 6) % 2 ? '#35c46b' : '#ffd23c';
    parts.screen.write(ringing ? 'নেতা' : '...', { bg: ringing ? blink : '#8b8fa0' });

    if (e.live && ringing && near) {
      const away = Math.atan2(d.x - player.x, d.z - player.z);
      for (const turn of DODGES) {
        const sin = Math.sin(away + turn);
        const cos = Math.cos(away + turn);
        const x = d.x + sin * HOP_SPEED * dt;
        const z = d.z + cos * HOP_SPEED * dt;
        if (blocked(x + sin * 0.8, z + cos * 0.8)) continue;
        d.x = x;
        d.z = z;
        break;
      }
    }
    group.position.set(d.x, 0, d.z);
    d.voice.mouth.set(d.x, 2.9, d.z);
  },
  goal: ({ data: { x, z } }) => ({ x, z, act: 'swing' }),
  swing(e) {
    const d = e.data;
    if (d.quiet > 0 || !e.reach(d.x, d.z)) return;
    d.quiet = 1.5;
    e.sound('answer');
    e.point(d.x, d.z);
    if (e.done < 3) e.say(d.voice, 'answer', 1.7);
  },
  win(e) {
    e.data.quiet = 9;
    e.say(e.data.voice, 'won', 3);
  },
  lose(e) {
    e.data.quiet = 9;
    e.say(e.data.voice, 'lost', 2.6);
  },
});
