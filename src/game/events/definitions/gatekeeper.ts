import type { Point } from '../../core/math';
import { RIDDLES, type Riddle } from '../../dialogue/eventLines';
import type { Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';
import type { EventRun } from '../engine/EventRun';

/** Seconds to stand on a pad before it counts. */
const STAND = 0.75;

interface Pad extends Point {
  prop: Prop<'pad'>;
}

interface State {
  middle: Point;
  door: Prop<'door'>;
  man: EventActor;
  pads: Pad[];
  /** The riddles not asked yet. */
  bag: Riddle[];
  /** The index of the right pad. */
  right: number;
  /** The question still to be said aloud. */
  tell: string;
  /** The pad the player stands on, or -1, and for how long. */
  on: number;
  stand: number;
  /** Seconds before the next question. */
  pause: number;
  askNext: boolean;
}

/** Draws a riddle, shuffles its answers and paints them on the pads. */
function ask(e: Pick<EventRun, 'world' | 'task'>, bag: Riddle[], pads: Pad[]) {
  const { rand } = e.world;
  const [riddle] = bag.splice(Math.floor(rand() * bag.length), 1);
  if (!bag.length) bag.push(...RIDDLES);
  const answers = [riddle.answer, ...riddle.wrong];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [answers[i], answers[j]] = [answers[j], answers[i]];
  }
  answers.forEach((words, i) => pads[i].prop.parts.word.write(words, { bg: '#26547c' }));
  e.task = riddle.question;
  return { right: answers.indexOf(riddle.answer), tell: riddle.question };
}

/** A door without walls, and a keeper with riddles. */
export const gatekeeper = defineEvent<State>({
  id: 'gatekeeper',
  title: 'গেটকিপারের ধাঁধা',
  task: 'সঠিক উত্তরের উপর দাঁড়ান। ২টা ঠিক চাই!',
  limit: 34,
  need: 2,
  setup(e) {
    const middle = e.world.open(4.8, 4);
    const { x, z } = middle;
    const door = e.prop('door', x, z - 3);
    e.solid(x - 1.3, z - 3, 0.6);
    e.solid(x + 1.3, z - 3, 0.6);
    const man = e.person('guard', x + 3, z - 2.6, -0.2, 'salute', 'angry');
    man.size = 1.3;
    const pads = [-3.1, 0, 3.1].map((dx): Pad => ({ x: x + dx, z: z + 1.4, prop: e.prop('pad', x + dx, z + 1.4) }));
    e.say(man, 'start', 2.4, 'loud');
    const bag = [...RIDDLES];
    return { middle, door, man, pads, bag, ...ask(e, bag, pads), on: -1, stand: 0, pause: 0, askNext: false };
  },
  update(e, dt) {
    const d = e.data;
    d.pause -= dt;
    const on = d.pads.findIndex((p) => e.distance(p.x, p.z) < 1.15);
    if (on !== d.on) {
      d.on = on;
      d.stand = 0;
    }
    d.pads.forEach((p, i) => {
      p.prop.body.position.y = i === on ? -0.03 : Math.max(0, Math.sin(e.t * 4 + i)) * 0.05;
    });
    const { leaf } = d.door.parts;
    leaf.rotation.y += ((e.phase === 'won' ? -1.9 : -e.done * 0.35) - leaf.rotation.y) * Math.min(1, dt * 5);

    if (!e.live || d.pause > 0) return;
    if (d.tell && !d.askNext) {
      e.world.say(d.man, d.tell, 5);
      d.tell = '';
    }
    if (d.askNext) {
      d.askNext = false;
      d.stand = 0;
      Object.assign(d, ask(e, d.bag, d.pads));
      return;
    }
    if (on < 0) return;
    d.stand += dt;
    if (d.stand % 0.2 < dt) e.sound('beep');
    if (d.stand < STAND) return;

    const right = on === d.right;
    const pad = d.pads[on];
    pad.prop.parts.word.write(right ? 'ঠিক!' : 'ভুল!', { bg: right ? '#1f7a45' : '#e2283c' });
    d.stand = 0;
    d.pause = 1.5;
    d.askNext = true;
    e.sound(right ? 'right' : 'wrong');
    if (right) e.point(pad.x, pad.z);
    if (e.done < 2) e.say(d.man, right ? 'right' : 'wrong', 1.5, 'loud');
    d.man.body.overlay(right ? 'shock' : 'cheer', 0.9);
  },
  goal: ({ data: { middle } }) => ({ x: middle.x, z: middle.z + 1.4, act: 'think' }),
  win(e) {
    const { man, middle } = e.data;
    e.say(man, 'won', 3);
    e.world.puff(middle.x, 1.6, middle.z - 3.4, 12, ['#f1dcb4', '#ffffff'], 2.5, 0.35, 0.9);
  },
  lose: (e) => e.say(e.data.man, 'lost', 2.8),
});
