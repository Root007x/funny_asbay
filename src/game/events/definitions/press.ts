import type { Point } from '../../core/math';
import type { Prop } from '../props/types';
import { defineEvent, type EventActor } from '../types';

/** Seconds between two photos. */
const SHUTTER = 2.9;
/** Where the ring may jump, measured from the middle. */
const PLACES = [
  [-2, 0.7],
  [2, 0.7],
  [0, 2.2],
  [-1.6, 2.6],
  [1.4, 2.8],
] as const;

interface State {
  middle: Point;
  camera: Prop<'camera'>;
  ring: Prop<'ring'>;
  boss: EventActor;
  photographer: EventActor;
  /** Where the next photo is taken. */
  at: Point;
  /** Seconds the cameras have been running. */
  clock: number;
  shots: number;
  lastBeep: number;
  /** Seconds of flash left. */
  flash: number;
}

/** Stand in the ring when the camera flashes. */
export const press = defineEvent<State>({
  id: 'press',
  title: 'জরুরি সংবাদ সম্মেলন',
  task: 'Be in the yellow ring when the camera flashes. 3 photos!',
  limit: 26,
  need: 3,
  setup(e) {
    const { x, z } = e.world.open(4.6, 4);
    e.prop('podium', x, z - 1.9);
    e.solid(x, z - 1.9, 1.1);
    const camera = e.prop('camera', x + 3.5, z + 2.6);
    const ring = e.prop('ring', x, z + 1, 0, 1.55);
    const boss = e.person('neta', x, z - 2.9, 0, 'orate', 'happy');
    const photographer = e.person('selfie', x - 3.4, z + 0.8, 1.6, 'snap', 'happy');
    e.person('mic', x + 3.6, z - 0.2, -1.8, 'snap', 'shock');
    e.say(boss, 'start', 2.4);
    const at = { x, z: z + 1 };
    return { middle: { x, z }, camera, ring, boss, photographer, at, clock: 0, shots: 0, lastBeep: 3, flash: 0 };
  },
  update(e, dt) {
    const d = e.data;
    const { head, flash } = d.camera.parts;
    const { mat, fill } = d.ring.parts;
    const camera = d.camera.group.position;
    const ring = d.ring.group.position;
    if (e.live) d.clock += dt;
    const since = d.clock % SHUTTER;
    const beeps = Math.ceil((SHUTTER - since) / 0.6);

    head.rotation.y = Math.atan2(d.at.x - camera.x, d.at.z - camera.z);
    head.position.y = 1.6 + Math.sin(e.t * 6) * 0.04;
    mat.color.set(beeps <= 3 && Math.floor(since * 8) % 2 ? '#ffffff' : '#ffd23c');
    fill.scale.setScalar(Math.max(0.01, e.live ? since / SHUTTER : 0.3));
    fill.material.opacity = 0.4;
    flash.visible = d.flash > 0;
    if (d.flash > 0) {
      d.flash -= dt;
      flash.scale.setScalar(0.8 + (0.2 - d.flash) * 3);
    }
    if (e.live && beeps <= 3 && beeps !== d.lastBeep) e.sound('beep');
    d.lastBeep = beeps;

    if (e.live && Math.floor(d.clock / SHUTTER) > d.shots) {
      d.shots = Math.floor(d.clock / SHUTTER);
      d.flash = 0.2;
      e.sound('flash');
      e.world.puff(d.at.x, 1.4, d.at.z, 8, ['#ffffff', '#fffbe0'], 3, 0.15, 0.4);
      if (e.distance(d.at.x, d.at.z) < 1.9) {
        e.point(d.at.x, d.at.z);
        e.say(d.photographer, 'photo', 1.6);
      } else {
        e.say(d.boss, 'talk', 1.7);
      }
      const places = PLACES.map(([x, z]) => ({ x: d.middle.x + x, z: d.middle.z + z }));
      d.at = e.world.pick(places.filter((p) => Math.hypot(p.x - d.at.x, p.z - d.at.z) > 1.5));
    }
    ring.x += (d.at.x - ring.x) * Math.min(1, dt * 9);
    ring.z += (d.at.z - ring.z) * Math.min(1, dt * 9);
  },
  goal: ({ data: { at } }) => ({ x: at.x, z: at.z, act: 'go' }),
  win(e) {
    e.say(e.data.photographer, 'won', 3);
    e.data.boss.body.play('shock', 0.1, true);
  },
  lose: (e) => e.say(e.data.boss, 'lost', 2.8),
});
