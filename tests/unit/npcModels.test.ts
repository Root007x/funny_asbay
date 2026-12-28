import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModelLoader, type Model } from '../../src/game/assets/ModelLoader';
import { variedAppearance } from '../../src/game/characters/npc/appearance';
import { NPC_DEFINITIONS, NPC_IDS } from '../../src/game/characters/npc/definitions';
import { CLIP_OF, NPC_STATES, NpcAnimation } from '../../src/game/characters/npc/NpcAnimation';
import { NpcAssets, npcLacks } from '../../src/game/characters/npc/NpcAssets';
import { REACH, type NpcCharacter } from '../../src/game/characters/npc/NpcCharacter';
import { partsOf } from '../../src/game/characters/npc/NpcLooks';
import type { NpcAppearance, NpcId } from '../../src/game/characters/npc/types';
import { modelSkinMat } from '../../src/game/characters/materials';
import { mulberry } from '../../src/game/core/random';

const DT = 1 / 60;
/** The ball of the foot, seen from the ankle, for a foot of the usual length; and its height on the ground. */
const BALL_HEIGHT = 0.03;
const files = new Map<string, Buffer>();
const models = new Map<string, Model>();

beforeAll(async () => {
  await Promise.all(
    NPC_IDS.map(async (id) => {
      const url = NPC_DEFINITIONS[id].model;
      const file = readFileSync(`public/${url}`);
      const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
      const { scene, animations } = await new GLTFLoader().parseAsync(bytes, '');
      files.set(url, file);
      models.set(url, { scene, clips: new Map(animations.map((c) => [c.name, c])) });
    }),
  );
});

const modelOf = (id: NpcId) => models.get(NPC_DEFINITIONS[id].model)!;

/** Loads from the files read above and counts how often. */
class TestLoader extends ModelLoader {
  readonly asked: string[] = [];
  broken: string | null = null;
  protected override fetch(url: string): Promise<Model> {
    this.asked.push(url);
    if (url === this.broken) return Promise.reject(new Error('404'));
    return Promise.resolve(models.get(url)!);
  }
}

let loader: TestLoader;
let assets: NpcAssets;
beforeEach(() => {
  loader = new TestLoader();
  assets = new NpcAssets(loader, true);
});
afterEach(() => vi.restoreAllMocks());

const make = async (id: NpcId, changes?: Partial<NpcAppearance>) => {
  await assets.load(id);
  return assets.create(id, changes);
};
const meshOf = ({ root }: NpcCharacter, name = 'Body') => root.getObjectByName(name) as THREE.SkinnedMesh;
const place = ({ root }: NpcCharacter, joint: string, at = new THREE.Vector3()) => {
  root.updateWorldMatrix(true, true);
  return root.getObjectByName(joint)!.localToWorld(at.clone());
};
/** Calls back for some of the corners that are really drawn, where they are now. */
function eachPoint(npc: NpcCharacter, visit: (p: THREE.Vector3) => void, every = 7): void {
  npc.root.updateWorldMatrix(true, true);
  const v = new THREE.Vector3();
  const mesh = meshOf(npc);
  const index = mesh.geometry.index!;
  for (let i = 0; i < index.count; i += every)
    visit(mesh.getVertexPosition(index.getX(i), v).applyMatrix4(mesh.matrixWorld));
}

describe.each(NPC_IDS)('the model of "%s"', (id) => {
  const definition = NPC_DEFINITIONS[id];

  it('has every joint, clip, hairstyle, accessory and colour that its definition names', () => {
    expect(npcLacks(modelOf(id), definition)).toEqual([]);
    const { hair, accessories } = definition.defaultAppearance;
    expect(definition.hairstyles).toContain(hair);
    for (const name of accessories) expect(definition.accessories).toContain(name);
    // And nothing is left in the file that nobody could ever wear.
    expect([...partsOf(modelOf(id)).pieces].sort()).toEqual(
      [...definition.hairstyles, ...definition.accessories].sort(),
    );
  });

  it('starts its colour variations with the colours it was made in', () => {
    const slots = (['Body', 'Face'] as const).map((mesh) => {
      const { geometry } = modelOf(id).scene.getObjectByName(mesh) as THREE.SkinnedMesh;
      return geometry.userData.slots as Record<string, { color: string }>;
    });
    for (const [name, [first]] of Object.entries(definition.colorVariations))
      expect((slots[0][name] ?? slots[1][name]).color).toBe(first);
  });

  it('is light enough to have several on a phone', async () => {
    expect(files.get(definition.model)!.byteLength).toBeLessThan(600_000);
    const npc = await make(id);
    const triangles = ['Body', 'Face'].reduce((n, name) => n + meshOf(npc, name).geometry.index!.count / 3, 0);
    expect(triangles).toBeLessThan(19_000);
    expect(triangles).toBeGreaterThan(5_000);
  });

  it('stands on the ground, faces +z and is as high as defined', async () => {
    const npc = await make(id);
    let [low, high] = [9, 0];
    eachPoint(npc, (p) => ([low, high] = [Math.min(low, p.y), Math.max(high, p.y)]), 1);
    expect(Math.abs(low)).toBeLessThan(0.02);
    expect(high).toBeGreaterThan(npc.height - 0.08);
    expect(high).toBeLessThan(npc.height + 0.45);
    npc.enter('RUN', 0);
    npc.update(DT);
    expect(place(npc, 'mouth').z).toBeGreaterThan(0.15);
    expect(place(npc, 'thighL').x).toBeGreaterThan(place(npc, 'thighR').x);
  });

  it('plays every clip whole, on the ground and within its reach', async () => {
    const npc = await make(id);
    expect(npc.animation.available).toEqual(NPC_STATES);
    const hand = new THREE.Vector3();
    for (const state of NPC_STATES) {
      npc.enter(state, 0);
      const { duration } = modelOf(id).clips.get(CLIP_OF[state])!;
      let moved = 0;
      let low = 9;
      hand.copy(place(npc, 'handL'));
      for (let i = 0; i < 20; i++) {
        // Not to the very end, where a clip that plays once would give way.
        npc.update((duration * 0.85) / 20);
        const now = place(npc, 'handL');
        moved += now.distanceTo(hand);
        hand.copy(now);
        eachPoint(npc, (p) => {
          low = Math.min(low, p.y);
          expect(p.distanceTo(REACH.center)).toBeLessThan(REACH.radius);
        }, 61); // prettier-ignore
      }
      expect(moved, state).toBeGreaterThan(0.05);
      // A knee or a hem may press into the ground a little.
      expect(low, state).toBeGreaterThan(-0.13);
      expect(low, state).toBeLessThan(0.3);
    }
  });

  it.each(['WALK', 'RUN', 'PANIC', 'LOOK_BACK'] as const)('keeps its feet still on the ground in %s', async (state) => {
    const npc = await make(id);
    npc.enter(state, 0);
    const speed = npc.animation.speedOf(state);
    expect(speed).toBeGreaterThan(1);
    const step = 1 / 240;
    // The balls of the feet are where the feet are lowest ahead of the ankles.
    const rest = new THREE.Vector3(0, -0.07, 0.12);
    let [slid, planted] = [0, 0];
    let before: THREE.Vector3[] | null = null;
    for (let t = 0; t < 1.5; t += step) {
      npc.update(step);
      const now = ['footL', 'footR'].map((foot) => place(npc, foot, rest));
      now.forEach((p, i) => {
        if (!before || Math.max(p.y, before[i].y) > BALL_HEIGHT + 0.004) return;
        planted += step;
        slid += Math.abs(p.z - before[i].z + speed * step);
      });
      before = now;
    }
    expect(planted).toBeGreaterThan(0.1);
    expect(slid / planted / speed).toBeLessThan(0.12);
  });
});

describe('loading street characters', () => {
  it('loads nothing until it is asked, and then each file once', async () => {
    expect(loader.asked).toEqual([]);
    expect(assets.state('lazy')).toBe('absent');
    const both = Promise.all([assets.load('lazy'), assets.load('lazy')]);
    expect(assets.state('lazy')).toBe('loading');
    await both;
    await assets.load('lazy');
    for (let i = 0; i < 5; i++) assets.create('lazy');
    expect(loader.asked).toEqual(['models/npc/lazy.glb']);
    expect(assets.stats()).toEqual({ ready: ['lazy'], loading: [], failed: [], active: 5, looks: 1 });
  });

  it('goes on without a file that cannot be loaded, and can try again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    loader.broken = NPC_DEFINITIONS.runner.model;
    expect(await assets.preload(['nervous', 'runner'])).toEqual(['nervous']);
    expect(assets.stats()).toMatchObject({ ready: ['nervous'], failed: ['runner'] });
    expect(assets.error('runner')?.message).toBe('404');
    expect(warn).toHaveBeenCalledOnce();
    expect(() => assets.create('runner')).toThrow('not loaded');
    loader.broken = null;
    await assets.load('runner');
    expect(assets.state('runner')).toBe('ready');
    expect(assets.error('runner')).toBeNull();
  });

  it('refuses a file that is not as defined', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { nervous } = NPC_DEFINITIONS;
    const wrong = { ...nervous, hairstyles: ['mohawk'], colorVariations: { cape: ['#ffffff'] } };
    const strict = new NpcAssets(loader, false, { nervous: wrong });
    await expect(strict.load('nervous')).rejects.toThrow('the piece "mohawk", the colour "cape"');
    expect(npcLacks({ scene: new THREE.Group(), clips: new Map() }, nervous)).toContain('"Body"');
    const { scene, clips } = modelOf('nervous');
    const fewer = new Map([...clips].filter(([name]) => name !== 'hide'));
    expect(npcLacks({ scene, clips: fewer }, nervous)).toEqual(['the clip "hide"']);
  });

  it('keeps a model while somebody is made of it', async () => {
    const npc = await make('confused');
    expect(assets.unload('confused')).toBe(false);
    assets.release(npc);
    // Twice does no harm.
    assets.release(npc);
    expect(assets.stats()).toMatchObject({ active: 0, looks: 0 });
    expect(assets.unload('confused')).toBe(true);
    expect(assets.state('confused')).toBe('absent');
    await assets.load('confused');
    expect(loader.asked).toHaveLength(2);
  });

  it('is not surprised by a model that arrives after the end', async () => {
    const late = assets.load('dramatic');
    assets.dispose();
    await late;
    expect(assets.stats()).toEqual({ ready: [], loading: [], failed: [], active: 0, looks: 0 });
  });
});

describe('looks', () => {
  it('shares shapes between equals, and points and materials between all of a kind', async () => {
    const [a, b] = [await make('nervous'), await make('nervous')];
    const c = assets.create('nervous', { hair: 'bowl', accessories: [], colors: { shirt: '#ff0000' } });
    expect(meshOf(a).geometry).toBe(meshOf(b).geometry);
    expect(meshOf(c).geometry).not.toBe(meshOf(a).geometry);
    for (const name of ['position', 'normal', 'skinIndex', 'skinWeight'])
      expect(meshOf(c).geometry.attributes[name]).toBe(meshOf(a).geometry.attributes[name]);
    expect(meshOf(c).geometry.index!.count).toBeLessThan(meshOf(a).geometry.index!.count);
    for (const npc of [a, b, c]) expect(meshOf(npc).material).toBe(modelSkinMat);
    expect(assets.stats().looks).toBe(2);
    // One set of joints each, shared by body, face and outline.
    expect(meshOf(a).skeleton).not.toBe(meshOf(b).skeleton);
    expect(meshOf(a, 'Face').skeleton).toBe(meshOf(a).skeleton);
  });

  it('colours one character without touching the model or its neighbour', async () => {
    const plain = await make('overconfident');
    const was = (meshOf(plain).geometry.attributes.color.array as Uint8Array).slice();
    const green = assets.create('overconfident', { colors: { jacket: '#00ff00' } });
    expect(meshOf(plain).geometry.attributes.color.array).toEqual(was);
    const { slots } = (
      modelOf('overconfident').scene.getObjectByName('Body') as THREE.SkinnedMesh<THREE.BufferGeometry>
    ).geometry.userData as { slots: Record<string, { from: number; count: number }> };
    const { from, count } = slots.jacket;
    const dyed = meshOf(green).geometry.attributes.color;
    let brightest = 0;
    for (let i = 0; i < dyed.count; i++) {
      const color = [0, 1, 2, 3].map((k) => dyed.getComponent(i, k));
      if (i < from || i >= from + count) expect(color[0]).toBeCloseTo(was[i * 4] / 255, 5);
      else {
        expect([color[0], color[2]]).toEqual([0, 0]);
        brightest = Math.max(brightest, color[1]);
      }
      // The thickness of the outline is not a colour.
      expect(color[3]).toBeCloseTo(was[i * 4 + 3] / 255, 5);
    }
    expect(brightest).toBeGreaterThan(0.9);
  });

  it('refuses what the character does not have', async () => {
    await assets.load('lazy');
    expect(() => assets.create('lazy', { hair: 'pompadour' })).toThrow('"pompadour"');
    expect(() => assets.create('lazy', { accessories: ['crown'] })).toThrow('"crown"');
    expect(() => assets.create('lazy', { colors: { cape: '#ffffff' } })).toThrow('"cape"');
    expect(assets.stats()).toMatchObject({ active: 0, looks: 0 });
  });

  it('frees a look with its last wearer, and the shared points only with the last look', async () => {
    const npcs = [await make('runner'), await make('runner'), await make('runner', { hair: 'crop' })];
    const shapes = npcs.map((npc) => meshOf(npc).geometry);
    // Freeing a shape makes three.js free every attribute it still has at that moment.
    const freed: string[][] = [];
    for (const shape of new Set(shapes))
      shape.addEventListener('dispose', () => freed.push(Object.keys(shape.attributes)));
    assets.release(npcs[0]);
    expect(freed).toEqual([]);
    assets.release(npcs[1]);
    expect(freed).toEqual([[]]);
    expect(shapes[2].attributes.position).toBeDefined();
    assets.release(npcs[2]);
    expect(freed[1]).toContain('position');
  });

  it('varies within what is allowed, and the same way for the same chances', async () => {
    await assets.preload(NPC_IDS);
    const seen = new Set<string>();
    for (const id of NPC_IDS) {
      const definition = NPC_DEFINITIONS[id];
      for (let seed = 0; seed < 12; seed++) {
        const looks = variedAppearance(definition, mulberry(seed));
        expect(variedAppearance(definition, mulberry(seed))).toEqual(looks);
        for (const size of ['height', 'width', 'head'] as const)
          expect(Math.abs(looks.proportions[size] - 1)).toBeLessThanOrEqual(definition.proportionRange[size]);
        const npc = assets.create(id, looks);
        npc.enter('PANIC', 0);
        npc.update(0.2);
        let low = 9;
        eachPoint(npc, (p) => (low = Math.min(low, p.y)), 31);
        expect(low).toBeGreaterThan(-0.1);
        assets.release(npc);
        seen.add(JSON.stringify(looks));
      }
    }
    expect(seen.size).toBeGreaterThan(NPC_IDS.length * 11);
  });

  it('gives the feet of a larger body longer steps', async () => {
    const wide = await make('lazy', { proportions: { height: 1, width: 1.2, head: 1 } });
    const usual = assets.create('lazy');
    expect(wide.animation.speedOf('RUN')).toBeCloseTo(usual.animation.speedOf('RUN') * 1.2);
  });
});

describe('states', () => {
  it('lets several of a kind do different things', async () => {
    const [still, runs] = [await make('dramatic'), await make('dramatic')];
    runs.enter('RUN', 0);
    for (let i = 0; i < 20; i++) for (const npc of [still, runs]) npc.update(DT);
    expect([still.state, runs.state]).toEqual(['IDLE', 'RUN']);
    expect(place(still, 'footL').distanceTo(place(runs, 'footL'))).toBeGreaterThan(0.1);
  });

  it.each(NPC_IDS)('never jumps from one state to any other: "%s"', async (id) => {
    const npc = await make(id);
    const joints = ['head', 'handL', 'handR', 'footL', 'footR'];
    let before = joints.map((j) => place(npc, j));
    const go = (steps: number, what: string) => {
      for (let i = 0; i < steps; i++) {
        npc.update(DT);
        const now = joints.map((j) => place(npc, j));
        // The fastest hand of a clip covers about 0.25 a step, and a change of state comes on top.
        now.forEach((p, j) => expect(p.distanceTo(before[j]), `${joints[j]}, ${what}`).toBeLessThan(0.4));
        before = now;
      }
    };
    let wait = 0;
    for (const from of NPC_STATES)
      for (const to of NPC_STATES) {
        npc.enter(from);
        // At another moment of the clip each time.
        go(14 + (wait = (wait + 5) % 13), `to ${from}`);
        npc.enter(to);
        go(8, `${from} to ${to}`);
      }
  });

  it('comes to rest exactly in the pose of the clip', async () => {
    const [came, was] = [await make('dramatic'), await make('dramatic')];
    came.enter('PANIC');
    for (let i = 0; i < 20; i++) came.update(DT);
    came.enter('HIDE');
    was.enter('HIDE', 0);
    for (let i = 0; i < 30; i++) for (const npc of [came, was]) npc.update(DT);
    for (const joint of ['head', 'handL', 'handR', 'footL', 'footR'])
      expect(place(came, joint).distanceTo(place(was, joint))).toBeLessThan(1e-4);
  });

  it('keeps step when a runner looks back', async () => {
    const [looks, runs] = [await make('runner'), await make('runner')];
    for (const npc of [looks, runs]) {
      npc.enter('RUN', 0);
      npc.update(0.31);
    }
    looks.enter('LOOK_BACK', 0);
    for (let i = 0; i < 25; i++) for (const npc of [looks, runs]) npc.update(DT);
    // The hips turn with the head, so the feet cannot be quite the same.
    for (const foot of ['footL', 'footR']) expect(place(looks, foot).distanceTo(place(runs, foot))).toBeLessThan(0.15);
  });

  it('plays a reaction once, then goes on as before', async () => {
    const npc = await make('confused');
    npc.enter('WALK', 0);
    npc.enter('REACTION');
    npc.update(0.5);
    // Startled again in the middle of it: from the start, and still back to the walk.
    npc.enter('REACTION');
    const { duration } = modelOf('confused').clips.get('reaction')!;
    npc.update(duration - 0.4);
    expect(npc.state).toBe('REACTION');
    npc.update(0.4);
    expect(npc.state).toBe('WALK');
  });

  it('keeps time with the ground it covers', async () => {
    const npc = await make('nervous');
    const foot = () => place(npc, 'footL').z;
    npc.enter('RUN', 0);
    npc.animation.moveAt(0);
    npc.update(DT);
    const still = foot();
    npc.update(0.1);
    expect(foot()).toBeCloseTo(still, 5);
    npc.animation.moveAt(npc.animation.speedOf('RUN') * 1.3);
    npc.update(0.1);
    expect(Math.abs(foot() - still)).toBeGreaterThan(0.02);
  });

  it('says so when a model has no clip for a state, and makes none up', () => {
    const { scene, clips } = modelOf('lazy');
    const few = new Map([...clips].filter(([name]) => name === 'idle' || name === 'run'));
    const animation = new NpcAnimation(scene.clone(), few);
    expect(animation.available).toEqual(['IDLE', 'RUN']);
    expect(animation.enter('RUN')).toBe(true);
    expect(animation.enter('HIDE')).toBe(false);
    expect(animation.state).toBe('RUN');
    expect(animation.speedOf('HIDE')).toBe(0);
  });

  it('shows its feelings, unless told which', async () => {
    const npc = await make('overconfident');
    const eye = () => npc.root.getObjectByName('eyeL')!.scale.x;
    const settle = () => {
      for (let i = 0; i < 40; i++) npc.update(DT);
      return eye();
    };
    const calm = settle();
    npc.enter('PANIC');
    expect(settle()).toBeGreaterThan(calm + 0.1);
    npc.mood = 'sleepy';
    expect(settle()).toBeLessThan(calm);
    npc.mood = null;
    npc.enter('IDLE');
    expect(settle()).toBeCloseTo(calm, 2);
  });
});
