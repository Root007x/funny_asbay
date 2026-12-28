import type { Speaker } from '../../effects/SpeechBubbles';
import type { Solid } from '../../world/types';
import type { Prop } from '../props/types';
import { defineEvent } from '../types';
import { closest, mouthAt } from './helpers';

const LANE_Z = 2.85;
/** Papers that may lie about at once. */
const MAX_PAPERS = 7;

interface Paper {
  x: number;
  z: number;
  /** Where the van was when it threw it. */
  fromX: number;
  /** How much of its flight is over, 0 to 1. */
  flight: number;
  got: boolean;
  prop: Prop<'paper'>;
}

interface State {
  van: Prop<'van'>;
  bumper: Solid;
  voice: Speaker;
  x: number;
  /** 1 toward the right, -1 toward the left. */
  side: number;
  papers: Paper[];
  /** Seconds to the next throw. */
  toss: number;
  /** Seconds to stand still at the end of the road. */
  wait: number;
}

const headingYaw = (side: number) => (side > 0 ? 0 : Math.PI);

/** A van that throws its news away. */
export const newsVan = defineEvent<State>({
  id: 'newsVan',
  title: 'ব্রেকিং নিউজ গাড়ি',
  task: 'Run after the van and grab 6 papers.',
  limit: 30,
  need: 6,
  setup(e) {
    const { player } = e.world;
    const side = player.x > 0 ? -1 : 1;
    const x = Math.max(-36, Math.min(36, player.x - side * 15));
    const van = e.prop('van', x, LANE_Z, headingYaw(side));
    const bumper = e.solid(x, LANE_Z, 1.25);
    const voice = mouthAt(x, 3.4, LANE_Z, 'mic');
    e.say(voice, 'start', 2.4, 'loud');
    return { van, bumper, voice, x, side, papers: [], toss: 0.8, wait: 0 };
  },
  update(e, dt) {
    const d = e.data;
    const { world } = e;
    const { body, parts, group } = d.van;
    const over = !e.live && e.phase !== 'announce';

    d.wait -= dt;
    if (d.wait <= 0) d.x += d.side * dt * (over ? 12 : 4.6);
    if (!over && Math.abs(d.x) > 34 && Math.sign(d.x) === d.side) {
      d.side = -d.side;
      d.wait = 0.6;
      e.sound('honk');
    }
    group.position.x = d.bumper.x = d.x;
    group.rotation.y += (headingYaw(d.side) - group.rotation.y) * Math.min(1, dt * 7);
    body.position.y = Math.abs(Math.sin(e.t * 13)) * 0.07;
    body.rotation.x = Math.sin(e.t * 9) * 0.03;
    parts.dish.rotation.y = e.t * 3;
    d.voice.mouth.set(d.x, 3.4, LANE_Z);

    d.toss -= dt;
    if (!over && d.toss < 0 && d.papers.filter((p) => !p.got).length < MAX_PAPERS) {
      d.toss = 1.35;
      let x = 0;
      let z = 0;
      for (let tries = 0; tries < 12; tries++) {
        x = d.x - d.side * (2 + world.rand() * 2.5);
        z = -4.5 + world.rand() * 11.5;
        if (!world.blocked(x, z)) break;
      }
      if (!world.blocked(x, z)) {
        const prop = e.prop('paper', d.x, LANE_Z, world.rand() * 6);
        d.papers.push({ x, z, fromX: d.x, flight: 0, got: false, prop });
        e.sound('paper');
      }
    }

    for (const p of d.papers) {
      if (p.got) continue;
      p.flight = Math.min(1, p.flight + dt * 1.5);
      const landed = p.flight === 1;
      const bob = landed ? 0.12 + Math.sin(e.t * 5 + p.x) * 0.08 : 0;
      p.prop.group.position.set(
        p.fromX + (p.x - p.fromX) * p.flight,
        Math.sin(p.flight * Math.PI) * 2.6 + bob,
        LANE_Z + (p.z - LANE_Z) * p.flight,
      );
      p.prop.body.rotation.x = (1 - p.flight) * 9;
      if (!e.live || !landed || e.distance(p.x, p.z) >= 1.5) continue;
      p.got = true;
      e.drop(p.prop);
      e.point(p.x, p.z);
      e.sound('paper');
      if (e.done % 2 === 1) e.say(mouthAt(p.x, 1.6, p.z, 'selfie'), 'paper', 1.6);
    }
  },
  goal(e) {
    const { papers, x, side } = e.data;
    const loose = papers.filter((p) => !p.got);
    const next = closest(loose, (p) => e.distance(p.x, p.z));
    return next ? { x: next.x, z: next.z, act: 'go' } : { x: x - side * 3, z: LANE_Z + 1.6, act: 'go' };
  },
  win: (e) => e.say(e.data.voice, 'won', 2.8),
  lose: (e) => e.say(e.data.voice, 'lost', 2.8),
});
