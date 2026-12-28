import type { Point } from '../../core/math';
import { LINES } from '../../dialogue/lines';
import type { Speaker } from '../../effects/SpeechBubbles';
import type { Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';
import { bengaliDigits, mouthAt } from './helpers';

/** Seconds on the clock at the start, and at most. */
const CLOCK = 14;
/** Seconds a reset puts back. */
const PENALTY = 5;
const SNEAK_SPEED = 2.1;

interface State {
  button: Point;
  board: Prop<'clockBoard'>;
  buttonProp: Prop<'button'>;
  voice: Speaker;
  /** Seconds on the clock. */
  clock: number;
  /** Seconds to the next sneak. */
  next: number;
  /** The side the next sneak comes from. */
  turn: number;
  sneak: EventActor | null;
  /** How far down the button still is. */
  press: number;
}

/** Guard the clock from people who love to start over. */
export const countdown = defineEvent<State>({
  id: 'countdown',
  title: 'তারিখ রিসেট!',
  task: 'Guard the red button until the clock reaches zero. Swing at the sneaks!',
  limit: 32,
  need: CLOCK,
  count: ({ data }) => bengaliDigits(Math.ceil(data.clock)),
  setup(e) {
    const { x, z } = e.world.open(5, 3.6);
    const button = { x, z: z + 0.6 };
    const board = e.prop('clockBoard', x, z - 2.6);
    const buttonProp = e.prop('button', button.x, button.z);
    e.solid(button.x, button.z, 0.75);
    const voice = mouthAt(x, 3.7, z - 2.6, 'mic');
    const turn = e.world.rand() < 0.5 ? 1 : -1;
    e.say(voice, 'start', 2.4);
    return { button, board, buttonProp, voice, clock: CLOCK, next: 1.2, turn, sneak: null, press: 0 };
  },
  update(e, dt) {
    const d = e.data;
    const { world } = e;
    const { num } = d.board.parts;
    const press = Math.max(0, d.press - dt * 2);
    d.press = press;
    d.buttonProp.parts.cap.position.y = 0.86 - press * 0.16;
    if (e.live) {
      const before = Math.ceil(d.clock);
      d.clock = Math.max(0, d.clock - dt);
      if (Math.ceil(d.clock) !== before) e.sound('tock');
      e.done = d.clock <= 0 ? CLOCK : CLOCK - Math.ceil(d.clock);
    }
    if (e.phase !== 'won') {
      num.write(bengaliDigits(Math.ceil(d.clock)), { ink: d.clock < 5 ? '#ffd23c' : '#ff6b5c' });
    }
    num.mesh.scale.setScalar(1 + (d.clock % 1) * 0.08);
    d.board.body.rotation.z = press * Math.sin(e.t * 40) * 0.05;

    d.next -= dt;
    if (e.live && !d.sneak && d.next < 0) {
      d.turn = -d.turn;
      const kind = world.pick(['chamcha', 'chakhor'] as const);
      const z = d.button.z + (world.rand() - 0.3) * 2;
      d.sneak = e.person(kind, d.button.x + d.turn * 4.9, z, 0, 'sneak', 'sly');
      e.say(d.sneak, 'sneak', 1.5, 'quiet');
    }
    const { sneak } = d;
    if (!sneak || !e.live) return;
    sneak.yaw = Math.atan2(d.button.x - sneak.x, d.button.z - sneak.z);
    sneak.x += Math.sin(sneak.yaw) * SNEAK_SPEED * dt;
    sneak.z += Math.cos(sneak.yaw) * SNEAK_SPEED * dt;
    if (Math.hypot(sneak.x - d.button.x, sneak.z - d.button.z) >= 1.15) return;
    d.press = 1;
    d.clock = Math.min(CLOCK, d.clock + PENALTY);
    e.sound('reset');
    e.say(sneak, 'reset', 1.6, 'loud');
    sneak.body.play('cheer', 0.1);
    sneak.body.mood('happy');
    sneak.leave = 1.1;
    d.sneak = null;
    d.next = 2;
    world.puff(d.button.x, 1.2, d.button.z, 8, ['#e2283c', '#ffffff'], 3, 0.15, 0.5, 5);
  },
  goal({ data: { sneak, button } }) {
    return sneak ? { x: sneak.x, z: sneak.z, act: 'swing' } : { x: button.x, z: button.z + 1.8, act: 'wait' };
  },
  swing(e) {
    const { sneak } = e.data;
    if (!sneak || !e.reach(sneak.x, sneak.z)) return;
    e.data.sneak = null;
    e.data.next = 1.1;
    sneak.leave = 1.5;
    sneak.body.play('fly', 0.05, true);
    sneak.body.mood('dizzy');
    e.sound('bat');
    e.world.say(sneak, LINES.shout, 1.3, 'loud');
    e.world.puff(sneak.x, 1.2, sneak.z, 12, ['#ffd23c', '#ff5a8a', '#ffffff'], 4, 0.18, 0.6, 7);
  },
  win(e) {
    const { board, voice, sneak } = e.data;
    board.parts.num.write('কালকে আসেন', { ink: '#ffd23c', size: 60 });
    e.say(voice, 'won', 3);
    if (sneak) sneak.leave = 1;
  },
  lose: (e) => e.say(e.data.voice, 'lost', 2.8),
});
