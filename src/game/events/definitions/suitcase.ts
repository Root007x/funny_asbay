import type { Point } from '../../core/math';
import { SUITCASES } from '../../dialogue/eventLines';
import { caseName, type Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';
import { closest, mouthAt } from './helpers';

interface Suitcase extends Point {
  index: number;
  prop: Prop;
  /** Seconds since it was opened by mistake, or 0. */
  open: number;
  gone: boolean;
}

interface State {
  home: Point;
  /** The index of the right one. */
  wanted: number;
  owner: EventActor;
  cases: Suitcase[];
  carried: Suitcase | null;
}

/** Find the right colour among five, and bring it back. */
export const suitcase = defineEvent<State>({
  id: 'suitcase',
  title: 'হারানো স্যুটকেস',
  task: '',
  limit: 32,
  need: 2,
  setup(e) {
    const { world } = e;
    const home = world.open(1.8, 1.8);
    const wanted = Math.floor(world.rand() * 5);
    const { name, english } = SUITCASES[wanted];
    e.task = `Find the ${english} (${name}) suitcase and bring it back.`;
    const owner = e.person('chamcha', home.x, home.z, 0, 'weep', 'dizzy');
    world.say(owner, `আমার ${name} স্যুটকেস!`, 2.5, 'loud');
    const taken = [home];
    const cases = SUITCASES.map((_, index): Suitcase => {
      const at = world.open(1, 1, { from: home, min: 4, max: 13, avoid: taken, gap: 2.8 });
      taken.push(at);
      const prop = e.prop(caseName(index), at.x, at.z, world.rand() * 0.8 - 0.4);
      return { index, x: at.x, z: at.z, prop, open: 0, gone: false };
    });
    return { home, wanted, owner, cases, carried: null };
  },
  update(e, dt) {
    const d = e.data;
    const { player } = e.world;
    for (const s of d.cases) {
      const { body, group } = s.prop;
      if (s.open) {
        s.open += dt;
        body.rotation.x = -Math.min(1.4, s.open * 6);
        body.position.y = Math.max(0, Math.sin(Math.min(1, s.open * 1.6) * Math.PI) * 1.3);
        if (s.open > 0.9 && !s.gone) {
          s.gone = true;
          e.drop(s.prop);
        }
        continue;
      }
      if (d.carried === s) {
        group.position.set(player.x, player.y + 2.35 + Math.abs(Math.sin(e.t * 12)) * 0.12, player.z);
        group.rotation.y = player.yaw;
        continue;
      }
      body.position.y = Math.max(0, Math.sin(e.t * 5 + s.index * 1.7)) * 0.25;
      body.rotation.z = Math.sin(e.t * 7 + s.index) * 0.08;
      if (!e.live || d.carried || e.distance(s.x, s.z) >= 1.35) continue;
      if (s.index === d.wanted) {
        d.carried = s;
        body.rotation.z = 0;
        e.point(s.x, s.z);
        e.sound('found');
        e.say(d.owner, 'found', 1.8, 'loud');
        e.task = 'Got it! Take it back to the crying man.';
      } else {
        s.open = 0.01;
        e.sound('open');
        const colors = ['#fffaf0', SUITCASES[s.index].colour, '#ffd23c'];
        e.world.puff(s.x, 0.7, s.z, 10, colors, 3, 0.16, 0.7, 7);
        e.say(mouthAt(s.x, 1.4, s.z, 'selfie'), 'wrong', 1.7);
      }
    }
    if (e.live && d.carried && e.distance(d.home.x, d.home.z) < 2.1) e.point(d.home.x, d.home.z);
  },
  goal(e) {
    const { carried, home, cases } = e.data;
    const shut = cases.filter((s) => !s.open);
    const next = carried ? home : closest(shut, (s) => e.distance(s.x, s.z));
    return next && { x: next.x, z: next.z, act: 'go' };
  },
  win(e) {
    const d = e.data;
    if (d.carried) e.drop(d.carried.prop);
    d.carried = null;
    d.cases = d.cases.filter((s) => s.index !== d.wanted);
    e.prop(caseName(d.wanted), d.home.x + 1.2, d.home.z + 0.3);
    d.owner.body.play('cheer', 0.1);
    d.owner.body.mood('happy');
    e.say(d.owner, 'won', 3);
  },
  lose(e) {
    const d = e.data;
    if (d.carried) {
      e.drop(d.carried.prop);
      d.cases = d.cases.filter((s) => s !== d.carried);
      d.carried = null;
    }
    e.say(d.owner, 'lost', 2.8);
  },
});
