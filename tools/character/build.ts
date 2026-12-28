/**
 * Makes public/models/jharu-bhai.glb: npm run build:character
 * The figure is sculpted in body.ts, its joints are in skeleton.ts and its movements in animations.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { CLIPS } from './animations.ts';
import { sculpt, SOLIDS, type Part } from './body.ts';
import { Buffers } from './glb.ts';
import { Rig } from './rig.ts';
import { clamp, type Vec } from './sdf.ts';
import { JOINT_NAMES, JOINTS, jointAt, type JointName } from './skeleton.ts';

const OUT = new URL('../../public/models/', import.meta.url);
const NAME = 'jharu-bhai.glb';
const FRAMES_PER_SECOND = 40;
const LEAST_FRAMES = 16;
const VERTEX_DATA = 34962;
const TRIANGLES = 34963;
/** How dark the folds and undersides get. */
const SHADE = 0.55;

/** 1 in the open, less where other surfaces are near: the soft shade in folds, under the chin and beneath the shirt. */
function openness(p: Vec, n: Vec): number {
  let shut = 0;
  let weight = 1;
  for (let i = 1; i <= 4; i++) {
    const h = i * 0.032;
    shut += weight * Math.max(0, h - SOLIDS(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h));
    weight *= 0.62;
  }
  return 1 - SHADE * clamp(shut / 0.085, 0, 1);
}

const buffers = new Buffers();

/** One drawing for many parts. */
function join(parts: Part[]) {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const joints: number[] = [];
  const weights: number[] = [];
  const indices: number[] = [];
  for (const { mesh, weights: weigh, tint, bright, outline } of parts) {
    const ids = new Map<string, number>();
    const corner = (i: number, color: string) => {
      const key = `${i}${color}`;
      const known = ids.get(key);
      if (known !== undefined) return known;
      const id = positions.length / 3;
      ids.set(key, id);
      const p = mesh.points[i];
      const n = mesh.normals[i];
      positions.push(...p);
      normals.push(...n.map((v) => Math.round(clamp(v, -1, 1) * 127)), 0);
      const c = new THREE.Color(color);
      const shade = bright ? 1 : openness(p, n);
      const t = tint?.(...p) ?? [1, 1, 1];
      colors.push(...[c.r, c.g, c.b].map((v, k) => Math.round(clamp(v * t[k] * shade, 0, 1) * 255)));
      // The game reads how thick the outline is from the fourth number; the surface itself is never see-through.
      colors.push(Math.round((outline?.(...p) ?? 1) * 255));

      const strongest = Object.entries(weigh(...p))
        .filter(([, w]) => w > 0.004)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
      const sum = strongest.reduce((s, [, w]) => s + w, 0);
      const bytes = strongest.map(([, w]) => Math.round((w / sum) * 255));
      // They must add up exactly.
      bytes[0] += 255 - bytes.reduce((s, w) => s + w, 0);
      for (let k = 0; k < 4; k++) {
        joints.push(k < strongest.length ? JOINT_NAMES.indexOf(strongest[k][0] as JointName) : 0);
        weights.push(bytes[k] ?? 0);
      }
      return id;
    };
    mesh.triangles.forEach((t, i) => indices.push(...t.map((v) => corner(v, mesh.colors[i]))));
  }
  if (positions.length / 3 > 65535) throw new Error('Too many points for one drawing.');
  const primitive = {
    attributes: {
      POSITION: buffers.add(new Float32Array(positions), 3, { target: VERTEX_DATA, bounds: true }),
      NORMAL: buffers.add(new Int8Array(normals), 4, { target: VERTEX_DATA, normalized: true }),
      COLOR_0: buffers.add(new Uint8Array(colors), 4, { target: VERTEX_DATA, normalized: true }),
      JOINTS_0: buffers.add(new Uint8Array(joints), 4, { target: VERTEX_DATA }),
      WEIGHTS_0: buffers.add(new Uint8Array(weights), 4, { target: VERTEX_DATA, normalized: true }),
    },
    indices: buffers.add(new Uint16Array(indices), 1, { target: TRIANGLES }),
    material: 0,
  };
  return { primitive, points: positions.length / 3, triangles: indices.length / 3 };
}

// NORMAL has to have three numbers; four bytes keep it aligned, so its view gets a stride instead.
function fixNormals(): void {
  for (const a of buffers.accessors as { type: string; componentType: number; bufferView: number }[]) {
    if (a.componentType !== 5120) continue;
    a.type = 'VEC3';
    (buffers.bufferViews[a.bufferView] as { byteStride?: number }).byteStride = 4;
  }
}

function animate() {
  const rig = new Rig();
  return CLIPS.map((clip) => {
    const frames = Math.max(LEAST_FRAMES, Math.round(clip.seconds * FRAMES_PER_SECOND));
    const times = Float32Array.from({ length: frames + 1 }, (_, i) => (i / frames) * clip.seconds);
    const hasFeet = clip.pose(0).feet !== undefined;
    const moving = JOINT_NAMES.filter(
      (n) => !/^(eye|pupil|brow|mouth)/.test(n) && (hasFeet || !/^(thigh|shin|foot)/.test(n)),
    );
    const turns = new Map(moving.map((n) => [n, [] as number[]]));
    const hips: number[] = [];
    let worst = 0;
    for (let i = 0; i <= frames; i++) {
      rig.apply(clip.pose(i / frames));
      worst = Math.max(worst, rig.miss);
      hips.push(...rig.joints.hips.position.toArray());
      for (const [name, values] of turns) {
        const q = rig.joints[name].quaternion;
        const last = values.slice(-4);
        // The short way round from one frame to the next.
        const sign = last.length && last[0] * q.x + last[1] * q.y + last[2] * q.z + last[3] * q.w < 0 ? -1 : 1;
        values.push(q.x * sign, q.y * sign, q.z * sign, q.w * sign);
      }
    }
    if (worst > 0.001) console.warn(`${clip.name}: a leg is ${worst.toFixed(3)} too short.`);
    const input = buffers.add(times, 1, { bounds: true });
    const samplers: object[] = [{ input, output: buffers.add(new Float32Array(hips), 3) }];
    const channels: object[] = [{ sampler: 0, target: { node: JOINT_NAMES.indexOf('hips'), path: 'translation' } }];
    for (const [name, values] of turns) {
      channels.push({ sampler: samplers.length, target: { node: JOINT_NAMES.indexOf(name), path: 'rotation' } });
      samplers.push({ input, output: buffers.add(new Float32Array(values), 4) });
    }
    const { name, speed, loop } = clip;
    return { name, samplers, channels, extras: { loop, ...(speed && { speed }) } };
  });
}

const parts = sculpt();
const body = join(parts.filter((p) => p.ink));
const face = join(parts.filter((p) => !p.ink));
fixNormals();
const animations = animate();
const inverse = new Float32Array(
  JOINT_NAMES.flatMap((n) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...jointAt(n).map((v) => -v), 1]),
);
const inverseBindMatrices = buffers.add(inverse, 16);

const nodes: object[] = JOINT_NAMES.map((name) => {
  const { parent } = JOINTS[name];
  const from: Vec = parent ? jointAt(parent) : [0, 0, 0];
  const children = JOINT_NAMES.flatMap((n, i) => (JOINTS[n].parent === name ? [i] : []));
  return { name, translation: jointAt(name).map((v, i) => v - from[i]), ...(children.length && { children }) };
});
const first = nodes.length;
nodes.push(
  { name: 'Body', mesh: 0, skin: 0 },
  { name: 'Face', mesh: 1, skin: 0 },
  { name: 'JharuBhai', children: [0, first, first + 1] },
);

const file = buffers.pack({
  asset: { version: '2.0', generator: 'APA ASHBE! tools/character' },
  scene: 0,
  scenes: [{ nodes: [first + 2] }],
  nodes,
  meshes: [
    { name: 'Body', primitives: [body.primitive] },
    { name: 'Face', primitives: [face.primitive] },
  ],
  materials: [{ name: 'Toon', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 } }],
  skins: [{ joints: JOINT_NAMES.map((_, i) => i), skeleton: 0, inverseBindMatrices }],
  animations,
});
mkdirSync(OUT, { recursive: true });
writeFileSync(new URL(NAME, OUT), file);
console.log(
  `${NAME}: ${(file.length / 1024).toFixed(0)} KB, ${body.triangles + face.triangles} triangles, ` +
    `${body.points + face.points} points, ${JOINT_NAMES.length} joints, ${animations.length} clips.`,
);
