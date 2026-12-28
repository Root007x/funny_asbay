import type { Point } from '../../core/math';
import type { Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';
import { mouthAt } from './helpers';

/** Seconds between two beats, and how far off a clap may be. */
const BEAT = 1.7;
const TOLERANCE = 0.24;
/** How near the ring a clap counts. */
const EARSHOT = 4;

interface State {
  /** The middle of the rings. */
  ring: Point;
  speakers: EventActor[];
  still: Prop<'ring'>;
  moving: Prop<'ring'>;
  /** Seconds the beat has been running. */
  clock: number;
  lastBeat: number;
  lastClap: number;
}

/** Seconds from the nearest meeting of the rings. */
function offBeat(clock: number): number {
  const since = clock % BEAT;
  return since > BEAT / 2 ? BEAT - since : since;
}

/** Clap with the broom, on the beat. */
export const speech = defineEvent<State>({
  id: 'speech',
  title: 'ভাষণ প্রতিযোগিতা',
  task: '',
  limit: 28,
  need: 5,
  setup(e) {
    const { x, z } = e.world.open(4.4, 3.6);
    e.task = e.world.touch
      ? 'Stand near and tap the broom when the rings meet. 5 claps!'
      : 'Stand near and press Space when the rings meet. 5 claps!';
    const speaker = (kind: 'neta' | 'mic', dx: number, yaw: number, head: number) => {
      e.prop('stage', x + dx, z - 2);
      e.solid(x + dx, z - 2, 1);
      const man = e.person(kind, x + dx, z - 2.1, yaw, 'orate', 'happy');
      man.lift = 0.65;
      man.body.action('orate').time = head;
      return man;
    };
    const speakers = [speaker('neta', -2.6, 0.45, 0), speaker('mic', 2.6, -0.45, 0.5)];
    const ring = { x, z: z + 1.3 };
    const still = e.prop('ring', ring.x, ring.z, 0, 1.3);
    const moving = e.prop('ring', ring.x, ring.z, 0, 1);
    moving.parts.fill.visible = false;
    e.say(speakers[0], 'start', 2.4);
    return { ring, speakers, still, moving, clock: 0, lastBeat: -1, lastClap: NaN };
  },
  update(e, dt) {
    const d = e.data;
    if (e.live) d.clock += dt;
    const part = (d.clock % BEAT) / BEAT;
    const near = e.distance(d.ring.x, d.ring.z) < EARSHOT;
    const good = offBeat(d.clock) < TOLERANCE;
    d.moving.body.scale.setScalar(1.3 + (1 - part) * 2.6);
    d.moving.parts.mat.color.set(good ? '#ffffff' : '#ff5a8a');
    d.still.parts.mat.color.set(good ? '#3ddc75' : near ? '#ffd23c' : '#8b8fa0');
    d.still.parts.fill.material.opacity = good ? 0.6 : 0.25;

    const beat = Math.floor(d.clock / BEAT);
    if (!e.live || beat === d.lastBeat) return;
    d.lastBeat = beat;
    d.speakers.forEach((man, i) => {
      man.size = i === beat % 2 ? 1.18 : 1;
    });
    e.sound('beat');
    if (beat % 2 === 0) e.say(d.speakers[(beat / 2) % 2], 'talk', 1.8);
  },
  goal: ({ data: { ring, clock } }) => ({ x: ring.x, z: ring.z + 0.3, act: 'beat', off: offBeat(clock) }),
  swing(e) {
    const d = e.data;
    const { player } = e.world;
    if (e.distance(d.ring.x, d.ring.z) > EARSHOT) return;
    const beat = Math.round(d.clock / BEAT);
    if (beat === d.lastClap) return;
    const crowd = mouthAt(player.x, 2.6, player.z, 'chakhor');
    if (offBeat(d.clock) >= TOLERANCE) {
      e.sound('boo');
      e.say(crowd, 'boo', 1.1, 'quiet');
      return;
    }
    d.lastClap = beat;
    e.sound('clap');
    e.point(d.ring.x, d.ring.z);
    if (e.done < 5) e.say(crowd, 'clap', 1);
    e.world.puff(d.ring.x, 0.8, d.ring.z, 10, ['#ffd23c', '#35c4c9', '#ff5a8a'], 4, 0.15, 0.6, 6);
  },
  win(e) {
    for (const man of e.data.speakers) man.body.play('weep', 0.1);
    e.say(e.data.speakers[0], 'won', 3);
  },
  lose: (e) => e.say(e.data.speakers[1], 'lost', 2.8),
});
