import type { Point } from '../../core/math';
import type { Speaker } from '../../effects/SpeechBubbles';
import type { Prop } from '../props/types';
import { defineEvent } from '../types';
import { closest, mouthAt } from './helpers';

/** Seconds before a silenced loudspeaker wakes up again. */
const SLEEP = 13;

interface Loudspeaker extends Point {
  prop: Prop<'speaker'>;
  voice: Speaker;
  /** Seconds of silence left, or 0 while it talks. */
  asleep: number;
}

interface State {
  speakers: Loudspeaker[];
  /** Seconds to the next line. */
  talk: number;
  turn: number;
}

/** Three loudspeakers that will not stop. */
export const announce = defineEvent<State>({
  id: 'announce',
  title: 'শেষ না হওয়া ঘোষণা',
  task: 'Switch off all 3 loudspeakers before one wakes up again.',
  limit: 32,
  need: 3,
  setup(e) {
    const taken: Point[] = [];
    const speakers = [0, 1, 2].map((i): Loudspeaker => {
      const range = i ? { min: 7, max: 13 } : { min: 5, max: 11 };
      const at = e.world.open(1.2, 1.2, { from: i ? taken[0] : null, ...range, avoid: taken, gap: 7.5 });
      taken.push(at);
      const prop = e.prop('speaker', at.x, at.z);
      e.solid(at.x, at.z, 0.5);
      return { x: at.x, z: at.z, prop, voice: mouthAt(at.x, 4, at.z, 'mic'), asleep: 0 };
    });
    e.say(speakers[0].voice, 'start', 2.4, 'loud');
    return { speakers, talk: 2.2, turn: 0 };
  },
  update(e, dt) {
    const d = e.data;
    d.talk -= dt;
    for (const s of d.speakers) {
      const { horn, lamp } = s.prop.parts;
      if (e.live && s.asleep > 0) {
        s.asleep -= dt;
        if (s.asleep <= 0) {
          s.asleep = 0;
          e.done--;
          e.say(s.voice, 'again', 1.6);
          e.sound('drone');
        }
      }
      const talking = !s.asleep;
      const waking = s.asleep > 0 && s.asleep < 3;
      horn.rotation.y = talking ? Math.sin(e.t * 1.7 + s.x) * 0.8 : 0;
      horn.rotation.x = talking ? 0 : 0.9;
      horn.scale.setScalar(talking ? 1 + Math.max(0, Math.sin(e.t * 16)) * 0.14 : 0.9);
      const blink = waking && Math.floor(e.t * 8) % 2;
      lamp.material.color.set(talking ? '#ff3b3b' : blink ? '#ffd23c' : '#3ddc75');
    }
    if (!e.live || d.talk >= 0) return;
    d.talk = 2.1;
    const talking = d.speakers.filter((s) => !s.asleep);
    if (!talking.length) return;
    e.say(talking[d.turn++ % talking.length].voice, 'talk', 2);
    e.sound('drone');
  },
  goal(e) {
    const talking = e.data.speakers.filter((s) => !s.asleep);
    const next = closest(talking, (s) => e.distance(s.x, s.z));
    return next && { x: next.x, z: next.z, act: 'swing' };
  },
  swing(e) {
    const talking = e.data.speakers.filter((s) => !s.asleep);
    const s = closest(talking, (o) => e.distance(o.x, o.z));
    if (!s || !e.reach(s.x, s.z)) return;
    s.asleep = SLEEP;
    e.sound('unplug');
    e.point(s.x, s.z);
    e.world.puff(s.x, 1.4, s.z, 8, ['#ffd23c', '#ffffff'], 3, 0.14, 0.5, 6);
    if (e.done < 3) e.say(s.voice, 'off', 1.4);
  },
  win: (e) => e.say(e.data.speakers[0].voice, 'won', 2.8),
  lose: (e) => e.say(e.data.speakers[0].voice, 'lost', 2.8),
});
