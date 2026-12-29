import * as THREE from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BodyLanguage } from '../../src/game/characters/npc/BodyLanguage';
import { NPC_IDS } from '../../src/game/characters/npc/definitions';
import { EXPRESSION_NAMES, NPC_EXPRESSIONS, NPC_FACES } from '../../src/game/characters/npc/faces';
import { GESTURE_NAMES, GESTURES } from '../../src/game/characters/npc/gestures';
import { NPC_STATES } from '../../src/game/characters/npc/NpcAnimation';
import { NpcAssets } from '../../src/game/characters/npc/NpcAssets';
import { REACH, type NpcCharacter } from '../../src/game/characters/npc/NpcCharacter';
import type { NpcId } from '../../src/game/characters/npc/types';
import { models, readModels, TestLoader } from './npcModelFiles';

const DT = 1 / 60;
const LEGS = ['hips', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
beforeAll(readModels);

let assets: NpcAssets;
beforeEach(() => (assets = new NpcAssets(new TestLoader(), false)));

const make = async (id: NpcId) => {
  await assets.load(id);
  return assets.create(id);
};
const place = ({ root }: NpcCharacter, joint: string) => {
  root.updateWorldMatrix(true, true);
  return root.getObjectByName(joint)!.getWorldPosition(new THREE.Vector3());
};
/** Which way a joint faces, seen from the feet: 0 is ahead, positive to the figure's left. */
const facing = ({ root }: NpcCharacter, joint = 'head') => {
  root.updateWorldMatrix(true, true);
  const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(
    root.getObjectByName(joint)!.getWorldQuaternion(new THREE.Quaternion()),
  );
  return Math.atan2(ahead.x, ahead.z);
};
const pose = ({ root }: NpcCharacter) => {
  const all = new Map<string, THREE.Quaternion>();
  root.traverse((o) => o instanceof THREE.Bone && all.set(o.name, o.quaternion.clone().normalize()));
  return all;
};
const go = (npc: NpcCharacter, seconds: number, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    npc.update(DT);
    each?.();
  }
};
const calm = (npc: NpcCharacter) => Object.assign(npc.body.manner, { breath: 0, sway: 0, shiver: 0, lean: 0 });

describe('body language', () => {
  it('leaves nothing behind: without it the clip is exactly as it was', async () => {
    for (const id of NPC_IDS) {
      const [lively, plain] = [await make(id), await make(id)];
      Object.assign(lively.body.manner, { breath: 0.05, sway: 0.05, shiver: 0.05, lean: 0.2 });
      lively.body.look(1, 0.2);
      lively.body.perform('shrug');
      for (const npc of [lively, plain]) npc.enter('WALK');
      go(lively, 0.7);
      go(plain, 0.7);
      expect(pose(lively).get('chest')!.angleTo(pose(plain).get('chest')!)).toBeGreaterThan(0.02);
      calm(lively);
      lively.body.settle();
      // Whole seconds of it, so that anything that adds up would show.
      go(lively, 6);
      go(plain, 6);
      const [a, b] = [pose(lively), pose(plain)];
      for (const [name, q] of a) expect(q.angleTo(b.get(name)!), `${id} ${name}`).toBeLessThan(2e-3);
    }
  });

  it('never touches the legs, so the feet stay where the clip puts them', async () => {
    const [lively, plain] = [await make('dramatic'), await make('dramatic')];
    Object.assign(lively.body.manner, { breath: 0.05, sway: 0.05, shiver: 0.05, lean: 0.3 });
    for (const npc of [lively, plain]) npc.enter('RUN', 0);
    lively.body.look(-1);
    lively.body.perform('despair');
    go(lively, 0.9);
    go(plain, 0.9);
    for (const joint of LEGS) expect(place(lively, joint).distanceTo(place(plain, joint)), joint).toBeLessThan(1e-6);
    expect(place(lively, 'handL').distanceTo(place(plain, 'handL'))).toBeGreaterThan(0.05);
  });

  it('makes one gesture at a time', async () => {
    const npc = await make('runner');
    expect(npc.body.perform('warmUp')).toBe(true);
    go(npc, 0.5);
    expect(npc.body.perform('shrug')).toBe(false);
    expect(npc.body.gesture).toBe('warmUp');
    go(npc, 2);
    expect(npc.body.perform('shrug')).toBe(true);
  });

  it('changes nothing about the model or about anybody else', async () => {
    const [moves, still] = [await make('lazy'), await make('lazy')];
    const model = () => {
      const all: number[] = [];
      models.get(still.definition.model)!.scene.traverse((o) => all.push(...o.quaternion.toArray()));
      return all;
    };
    const was = model();
    const before = pose(still);
    moves.body.look(1.1);
    moves.body.perform('stretch');
    go(moves, 1);
    expect(model()).toEqual(was);
    for (const [name, q] of pose(still)) expect(q.angleTo(before.get(name)!)).toBeLessThan(1e-6);
  });

  it('turns the head to a place, whatever the clip does with it, and gives it back', async () => {
    for (const id of NPC_IDS)
      for (const yaw of [-0.9, 0.9]) {
        const npc = await make(id);
        npc.body.look(yaw);
        go(npc, 1);
        go(npc, 4, () => expect(Math.abs(facing(npc) - yaw), `${id} ${yaw}`).toBeLessThan(0.5));
        npc.body.look(null);
        const twin = await make(id);
        go(npc, 3);
        go(twin, 8);
        expect(Math.abs(facing(npc) - facing(twin)), id).toBeLessThan(0.01);
      }
  });

  it('never turns a head farther than a neck can', async () => {
    const npc = await make('nervous');
    npc.body.look(3);
    go(npc, 2);
    expect(facing(npc)).toBeLessThan(1.7);
  });

  it.each(NPC_IDS)('makes every gesture within reach, without a jump, and comes back from it: "%s"', async (id) => {
    const npc = await make(id);
    const joints = ['head', 'handL', 'handR', 'foreArmL', 'foreArmR'];
    for (const name of GESTURE_NAMES) {
      const start = joints.map((j) => place(npc, j));
      let before = start;
      let most = 0;
      npc.body.perform(name);
      expect(npc.body.gesture).toBe(name);
      go(npc, GESTURES[name].seconds + 0.1, () => {
        const now = joints.map((j) => place(npc, j));
        now.forEach((p, i) => {
          expect(p.distanceTo(before[i]), `${name} ${joints[i]}`).toBeLessThan(0.13);
          expect(p.distanceTo(REACH.center)).toBeLessThan(REACH.radius - 0.25);
          most = Math.max(most, p.distanceTo(start[i]));
        });
        before = now;
      });
      expect(most, name).toBeGreaterThan(0.03);
      expect(npc.body.gesture).toBeNull();
    }
  });

  it('goes over to another clip in the middle of a gesture without a jump', async () => {
    const joints = ['head', 'handL', 'handR'];
    for (const state of NPC_STATES) {
      const npc = await make('overconfident');
      npc.body.look(1);
      npc.body.perform('comeOn');
      go(npc, 0.8);
      const shown = joints.map((j) => place(npc, j));
      npc.enter(state);
      // What is drawn between the change and the next step is still the same.
      joints.forEach((j, i) => expect(place(npc, j).distanceTo(shown[i])).toBeLessThan(1e-6));
      let before = shown;
      npc.body.settle();
      go(npc, 0.6, () => {
        const now = joints.map((j) => place(npc, j));
        now.forEach((p, i) => expect(p.distanceTo(before[i]), `${state} ${joints[i]}`).toBeLessThan(0.4));
        before = now;
      });
      expect(npc.body.gesture).toBeNull();
    }
  });

  it('is not counted twice when the clip changes', async () => {
    const [leans, plain] = [await make('runner'), await make('runner')];
    leans.body.manner.lean = 0.3;
    for (const npc of [leans, plain]) go(npc, 1.5);
    // Toward the right shoulder, which is at -x.
    expect(place(leans, 'head').x).toBeLessThan(place(plain, 'head').x - 0.05);
    const turn = (npc: NpcCharacter) => {
      npc.root.updateWorldMatrix(true, true);
      return npc.root.getObjectByName('chest')!.getWorldQuaternion(new THREE.Quaternion());
    };
    for (const state of ['WALK', 'HIDE', 'IDLE'] as const) {
      for (const npc of [leans, plain]) npc.enter(state);
      for (let i = 0; i < 20; i++) {
        for (const npc of [leans, plain]) npc.update(DT);
        expect(turn(leans).angleTo(turn(plain)), `${state} ${i}`).toBeCloseTo(0.3, 1);
      }
    }
  });

  it('does what it can with the joints there are', () => {
    const root = new THREE.Group();
    const head = new THREE.Bone();
    head.name = 'head';
    root.add(head);
    const body = new BodyLanguage(root);
    expect(body.lacks).toEqual(['spine', 'chest', 'neck', 'upperArmL', 'foreArmL', 'upperArmR', 'foreArmR']);
    body.look(1);
    body.perform('shrug');
    for (let i = 0; i < 60; i++) {
      body.lift();
      body.update(DT);
    }
    expect(head.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.3);
    const nothing = new BodyLanguage(new THREE.Group());
    nothing.look(1);
    expect(() => nothing.update(DT)).not.toThrow();
  });

  it('is the same whether it is asked often or seldom', async () => {
    const [often, seldom] = [await make('confused'), await make('confused')];
    for (const npc of [often, seldom]) {
      npc.body.look(0.8);
      npc.body.perform('scratchHead');
    }
    for (let i = 0; i < 60; i++) often.update(DT);
    for (let i = 0; i < 15; i++) seldom.update(DT * 4);
    for (const joint of ['head', 'handR'])
      expect(place(often, joint).distanceTo(place(seldom, joint)), joint).toBeLessThan(0.03);
  });
});

describe('expressions', () => {
  it('are the six, each with a Bengali name and a face of its own', () => {
    expect(EXPRESSION_NAMES).toEqual(['FRIGHTENED', 'SURPRISED', 'CONFUSED', 'CONFIDENT', 'DRAMATIC', 'RELIEVED']);
    expect(EXPRESSION_NAMES.map((name) => NPC_EXPRESSIONS[name].label)).toEqual([
      ...['ভয় পাওয়া', 'অবাক', 'বিভ্রান্ত', 'আত্মবিশ্বাসী', 'নাটকীয়', 'স্বস্তি'],
    ]);
    const faces = EXPRESSION_NAMES.map((name) => NPC_FACES[NPC_EXPRESSIONS[name].mood].join());
    expect(new Set(faces).size).toBe(6);
  });

  it('go before the face of the state, and are gone when nobody asks for one', async () => {
    const npc = await make('lazy');
    const eye = () => npc.root.getObjectByName('eyeL')!.scale.x;
    const settled = () => (go(npc, 0.7), eye());
    const own = settled();
    npc.expression = 'SURPRISED';
    expect(npc.face).toBe(NPC_EXPRESSIONS.SURPRISED.mood);
    expect(settled()).toBeGreaterThan(own + 0.1);
    npc.enter('HIDE');
    expect(npc.face).toBe(NPC_EXPRESSIONS.SURPRISED.mood);
    npc.mood = 'sleepy';
    expect(npc.face).toBe('sleepy');
    npc.mood = npc.expression = null;
    expect(npc.face).toBe('worried');
    npc.enter('IDLE');
    expect(settled()).toBeCloseTo(own, 2);
  });
});
