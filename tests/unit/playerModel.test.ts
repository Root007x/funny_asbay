import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Model } from '../../src/game/assets/ModelLoader';
import { Attachment } from '../../src/game/characters/attachments';
import { Person } from '../../src/game/characters/Person';
import { PersonPool } from '../../src/game/characters/PersonPool';
import { lacks, PLAYER_MODEL, playerFigure } from '../../src/game/characters/playerModel';
import { simpleFigure } from '../../src/game/characters/simpleFigure';
import { DRAWN_FOR } from '../../src/game/player/PlayerAnimation';

const DT = 1 / 60;
/** The ball of the foot, seen from the ankle, and its height when the sole is on the ground. */
const BALL = [0, -0.07, 0.12] as const;
const BALL_HEIGHT = 0.03;

describe('the player model', () => {
  let file: Buffer;
  let model: Model;
  beforeAll(async () => {
    file = readFileSync(`public/${PLAYER_MODEL}`);
    const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
    const { scene, animations } = await new GLTFLoader().parseAsync(bytes, '');
    model = { scene, clips: new Map(animations.map((c) => [c.name, c])) };
  });

  const figure = () => playerFigure(model, true);
  const place = (root: THREE.Object3D, joint: string, at: readonly [number, number, number] = [0, 0, 0]) => {
    root.updateWorldMatrix(true, true);
    return root.getObjectByName(joint)!.localToWorld(new THREE.Vector3(...at));
  };
  /** The bounds of the body as it stands now. */
  const bounds = (root: THREE.Object3D) => {
    root.updateWorldMatrix(true, true);
    const body = root.getObjectByName('Body') as THREE.SkinnedMesh;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const { count } = body.geometry.attributes.position;
    for (let i = 0; i < count; i++) box.expandByPoint(body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld));
    return box;
  };

  it('has every joint and every clip the game asks for', () => {
    expect(lacks(model)).toEqual([]);
  });

  it('is told apart from a model that lacks something', () => {
    const clips = new Map(model.clips);
    clips.delete('run');
    expect(lacks({ scene: model.scene, clips })).toEqual(['the clip "run"']);
    expect(lacks({ scene: new THREE.Group(), clips })).toContain('"gripR"');
  });

  it('is light enough for a phone', () => {
    let triangles = 0;
    model.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) triangles += ((o as THREE.Mesh).geometry.index?.count ?? 0) / 3;
    });
    expect(file.byteLength).toBeLessThan(750_000);
    expect(triangles).toBeLessThan(22_000);
    expect(triangles).toBeGreaterThan(5_000);
  });

  it('stands on the ground, is as tall as the others and faces +z', () => {
    const person = new Person('player', figure());
    person.play('idle', 0);
    person.update(DT);
    const box = bounds(person.root);
    expect(Math.abs(box.min.y)).toBeLessThan(0.02);
    expect(box.max.y).toBeGreaterThan(2);
    expect(box.max.y).toBeLessThan(2.5);
    expect(place(person.root, 'mouth').z).toBeGreaterThan(0.2);
    expect(place(person.root, 'handL').x).toBeGreaterThan(place(person.root, 'gripR').x);
  });

  for (const gait of ['walk', 'run', 'sprint'] as const) {
    it(`keeps its feet still on the ground when it ${gait}s`, () => {
      const speed = DRAWN_FOR[gait];
      expect(model.clips.get(gait)!.userData).toMatchObject({ speed });
      const person = new Person('player', figure());
      person.play(gait, 0);
      const step = 1 / 240;
      let slid = 0;
      let planted = 0;
      let before = [new THREE.Vector3(0, 1), new THREE.Vector3(0, 1)];
      for (let t = 0; t < person.duration(gait) * 2; t += step) {
        person.update(step);
        const now = ['footL', 'footR'].map((foot) => place(person.root, foot, BALL));
        now.forEach((p, i) => {
          expect(p.y).toBeGreaterThan(BALL_HEIGHT - 0.02);
          if (Math.max(p.y, before[i].y) > BALL_HEIGHT + 0.001) return;
          planted += step;
          // The ground runs backward below the body.
          slid += Math.abs(p.z - before[i].z + speed * step);
        });
        before = now;
      }
      expect(planted).toBeGreaterThan(0.1);
      expect(slid / planted / speed).toBeLessThan(0.05);
    });
  }

  it('holds the broom in its right hand, wherever the arm goes', () => {
    const person = new Person('player', figure());
    person.play('run', 0);
    const seen = new THREE.Box3();
    for (let i = 0; i < 30; i++) {
      person.update(DT);
      const hand = place(person.root, 'gripR');
      person.broom!.updateWorldMatrix(true, false);
      expect(person.broom!.localToWorld(new THREE.Vector3()).distanceTo(hand)).toBeLessThan(1e-6);
      seen.expandByPoint(hand);
    }
    expect(seen.getSize(new THREE.Vector3()).length()).toBeGreaterThan(0.2);
  });

  it('lets anything be held at any joint, moved, turned and scaled', () => {
    const { root } = figure();
    const thing = new THREE.Group();
    const held = new Attachment(root, thing, { joint: 'handL', position: [0.1, 0, 0], scale: 2 });
    root.updateWorldMatrix(true, true);
    expect(thing.localToWorld(new THREE.Vector3()).distanceTo(place(root, 'handL', [0.1, 0, 0]))).toBeLessThan(1e-6);
    expect(thing.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(2);
    held.adjust({ rotation: [0, 0, Math.PI / 2] });
    root.updateWorldMatrix(true, true);
    const up = thing.localToWorld(new THREE.Vector3(0, 1, 0));
    expect(up.distanceTo(place(root, 'handL', [-1, 0, 0]))).toBeLessThan(1e-6);
    held.detach();
    expect(thing.parent).toBeNull();
    expect(() => new Attachment(root, thing, { joint: 'tentacle' })).toThrow('tentacle');
  });

  it('gives each figure its own skeleton but shares the shapes', () => {
    const [a, b] = [figure(), figure()].map((f) => f.root.getObjectByName('Body') as THREE.SkinnedMesh);
    expect(a.geometry).toBe(b.geometry);
    expect(a.skeleton).not.toBe(b.skeleton);
  });

  describe('playing clips', () => {
    /** How far the joints are apart between two bodies. */
    const apart = (a: Person, b: Person, joints: string[]) =>
      Math.max(...joints.map((j) => place(a.root, j).distanceTo(place(b.root, j))));
    const FEET = ['footL', 'footR'];

    it('never jumps from one pose to the next', () => {
      const person = new Person('player', figure());
      person.play('idle', 0);
      person.update(DT);
      const joints = ['head', 'handL', 'gripR', ...FEET];
      let before = joints.map((j) => place(person.root, j));
      const plan: Record<number, () => void> = {
        20: () => person.play('run', 0.12),
        50: () => person.play('sprint', 0.14),
        80: () => person.play('jump', 0.06, true),
        115: () => person.play('run', 0.12),
        116: () => person.overlay('land', 0.24, { fade: 0.05 }),
        150: () => person.play('idle', 0.16),
        180: () => person.overlay('backlift', 0.8, { after: 'hold', fade: 0.18 }),
        200: () => person.endOverlay(),
      };
      for (let i = 0; i < 240; i++) {
        plan[i]?.();
        person.update(DT);
        const now = joints.map((j) => place(person.root, j));
        // A hand in a sprint covers about 0.15 a step.
        now.forEach((p, j) => expect(p.distanceTo(before[j]), `${joints[j]} in step ${i}`).toBeLessThan(0.3));
        before = now;
      }
    });

    it('goes on running below the cricket shot, but takes its stance when standing', () => {
      const [runner, batter] = [new Person('player', figure()), new Person('player', figure())];
      for (const free of [false, true]) {
        for (const p of [runner, batter]) {
          p.play('run', 0);
          p.legs = free;
          p.update(0.3);
        }
        batter.overlay('backlift', 0.8, { after: 'hold' });
        for (let i = 0; i < 40; i++) for (const p of [runner, batter]) p.update(DT);
        const feet = apart(runner, batter, FEET);
        expect(apart(runner, batter, ['gripR'])).toBeGreaterThan(0.3);
        if (free) expect(feet).toBeGreaterThan(0.2);
        // The hips turn with the shot, so the feet cannot be quite the same.
        else expect(feet).toBeLessThan(0.35);
        batter.endOverlay();
      }
    });

    it('plays the last pose of the clip below again after an overlay', () => {
      const [plain, person] = [new Person('player', figure()), new Person('player', figure())];
      for (const p of [plain, person]) p.play('idle', 0);
      person.overlay('swing', 0.4, { fade: 0.05 });
      for (let i = 0; i < 40; i++) for (const p of [plain, person]) p.update(DT);
      expect(person.overlaid).toBe('');
      expect(apart(plain, person, ['head', 'gripR', ...FEET])).toBeLessThan(1e-3);
    });

    it('takes on the model in the middle of a movement', () => {
      const pool = new PersonPool(new THREE.Scene(), false);
      pool.hide('player', true);
      const person = pool.borrow('player');
      expect(person.root.children[0].visible).toBe(false);
      person.play('run', 0);
      person.overlay('backlift', 0.8, { after: 'hold' });
      person.update(0.2);
      const old = person.broom;
      pool.dress('player', figure);
      expect(person.root.children).toHaveLength(1);
      expect(person.root.children[0].visible).toBe(true);
      expect(person).toMatchObject({ now: 'run', overlaid: 'backlift' });
      expect(person.broom).not.toBe(old);
      // Bodies made later look the same.
      expect(pool.borrow('player').root.getObjectByName('gripR')).toBeDefined();
      expect(pool.borrow('neta').root.getObjectByName('gripR')).toBeUndefined();
    });

    it('leaves everybody as they were when the new looks fail', () => {
      const pool = new PersonPool(new THREE.Scene(), false);
      const person = pool.borrow('player');
      const broken = () => {
        throw new Error('broken');
      };
      expect(() => pool.dress('player', broken)).toThrow('broken');
      person.play('run', 0);
      expect(() => pool.borrow('player').update(DT)).not.toThrow();
    });

    it('can do the same with the simple figure, which stands in when there is no model', () => {
      const person = new Person('player', simpleFigure('player', false));
      for (const clip of model.clips.keys()) {
        person.play(clip as 'idle', 0.1);
        expect(() => person.update(DT)).not.toThrow();
      }
      expect(person.broom).not.toBeNull();
    });
  });
});
