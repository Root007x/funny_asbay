import type { Point } from '../../core/math';
import { DATE_REELS } from '../../dialogue/eventLines';
import type { Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';

const REELS = [DATE_REELS.day, DATE_REELS.month, DATE_REELS.year] as const;

interface State {
  at: Point;
  machine: Prop<'dateMachine'>;
  man: EventActor;
  spin: number;
  /** How hard the machine still shakes from the last hit. */
  kick: number;
}

/** Three date reels; the date is never a real one. */
export const returnDate = defineEvent<State>({
  id: 'returnDate',
  title: 'ফেরার তারিখ মেশিন',
  task: 'Hit the machine 3 times to stop the date.',
  limit: 20,
  need: 3,
  setup(e) {
    const at = e.world.open(2.6, 2.4);
    const machine = e.prop('dateMachine', at.x, at.z);
    e.solid(at.x, at.z, 1.5);
    const man = e.person('chamcha', at.x - 2.6, at.z + 0.3, 0.6, 'orate', 'happy');
    e.say(man, 'start', 2.4);
    return { at, machine, man, spin: 0, kick: 0 };
  },
  update(e, dt) {
    const d = e.data;
    const { body, parts } = d.machine;
    d.kick = Math.max(0, d.kick - dt * 3);
    d.spin += dt * 11;
    body.rotation.z = Math.sin(e.t * 38) * (0.012 + d.kick * 0.06);
    body.scale.set(1 + d.kick * 0.07, 1 - d.kick * 0.1, 1);
    parts.lever.rotation.x = d.kick * 1.7;
    for (let i = e.done; i < 3; i++) {
      const reel = REELS[i];
      const words = reel[Math.floor(d.spin + i * 2) % reel.length];
      parts.reels[i].write(words, { bg: i % 2 ? '#ffe9b8' : '#fff6df', ink: '#ffd23c' });
    }
    if (e.live && e.t % 0.4 < dt && e.done < 3) e.sound('tock');
  },
  goal: ({ data: { at } }) => ({ x: at.x, z: at.z + 1.6, act: 'swing' }),
  swing(e) {
    const { at, man } = e.data;
    if (!e.reach(at.x, at.z + 0.6)) return;
    e.data.kick = 1;
    e.point(at.x, at.z + 1);
    e.sound('reel');
    if (e.done < 3) e.say(man, 'hit', 1.4);
  },
  win(e) {
    const { machine, man } = e.data;
    const [day, month, year] = REELS.map((reel) => reel[Math.floor(e.world.rand() * reel.length)]);
    [day, month, year].forEach((words, i) => machine.parts.reels[i].write(words, { bg: '#ffd23c' }));
    e.world.say(man, `তারিখ: ${day} ${month}, ${year}!`, 3, 'loud');
    man.body.play('shock', 0.1, true);
  },
});
