/** Turns a sculpted figure, its joints and its movements into one .glb file. */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import type { Clip } from './animations.ts';
import type { Part } from './body.ts';
import { Buffers } from './glb.ts';
import { Rig } from './rig.ts';
import { clamp, type Sdf, type Vec } from './sdf.ts';
import type { JointName, Skeleton } from './skeleton.ts';

export interface Character {
  /** Below public/models/. */
  file: string;
  /** What the outermost node is called. */
  name: string;
  skeleton: Skeleton;
  /** How long the feet are, 1 for the usual. */
  foot?: number;
  parts: Part[];
  /** Every solid that throws a soft shadow on the others. */
  solids: Sdf;
  clips: Clip[];
  /** Colours the game may change. A part uses one as "@name". */
  palette?: Readonly<Record<string, string>>;
  /** Fewer frames, and turns in half the space. */
  compact?: boolean;
}

const OUT = new URL('../../public/models/', import.meta.url);
const LEAST_FRAMES = 16;
const VERTEX_DATA = 34962;
const TRIANGLES = 34963;
/** How dark the folds and undersides get. */
const SHADE = 0.55;

/** 1 in the open, less where other surfaces are near: the soft shade in folds, under the chin and beneath the shirt. */
function openness(solids: Sdf, p: Vec, n: Vec): number {
  let shut = 0;
  let weight = 1;
  for (let i = 1; i <= 4; i++) {
    const h = i * 0.032;
    shut += weight * Math.max(0, h - solids(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h));
    weight *= 0.62;
  }
  return 1 - SHADE * clamp(shut / 0.085, 0, 1);
}

/** One drawing for many parts. */
function join(buffers: Buffers, parts: Part[], { skeleton, solids, palette = {} }: Character) {
  const jointNames = Object.keys(skeleton);
  const slotNames = Object.keys(palette);
  const positions: Vec[] = [];
  const normals: number[][] = [];
  const colors: number[][] = [];
  const joints: number[][] = [];
  const weights: number[][] = [];
  /** Which changeable colour each point has, or 0. */
  const slots: number[] = [];
  const indices: number[] = [];
  const pieces: Record<string, [from: number, count: number]> = {};
  // What everybody wears comes first.
  const sorted = [...parts].sort((a, b) => (a.piece ?? '').localeCompare(b.piece ?? ''));
  for (const { mesh, weights: weigh, tint, bright, outline, piece } of sorted) {
    const ids = new Map<string, number>();
    const corner = (i: number, color: string) => {
      const key = `${i}${color}`;
      const known = ids.get(key);
      if (known !== undefined) return known;
      const id = positions.length;
      ids.set(key, id);
      const p = mesh.points[i];
      const n = mesh.normals[i];
      positions.push(p);
      normals.push([...n.map((v) => Math.round(clamp(v, -1, 1) * 127)), 0]);
      const slot = color.startsWith('@') ? slotNames.indexOf(color.slice(1)) + 1 : 0;
      if (color.startsWith('@') && !slot) throw new Error(`The palette has no "${color}".`);
      slots.push(slot);
      const c = new THREE.Color(slot ? palette[slotNames[slot - 1]] : color);
      const shade = bright ? 1 : openness(solids, p, n);
      const t = tint?.(...p) ?? [1, 1, 1];
      colors.push([
        ...[c.r, c.g, c.b].map((v, k) => Math.round(clamp(v * t[k] * shade, 0, 1) * 255)),
        // The game reads how thick the outline is from the fourth number; the surface itself is never see-through.
        Math.round((outline?.(...p) ?? 1) * 255),
      ]);

      const strongest = Object.entries(weigh(...p))
        .filter(([, w]) => w > 0.004)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
      const sum = strongest.reduce((s, [, w]) => s + w, 0);
      const bytes = strongest.map(([, w]) => Math.round((w / sum) * 255));
      // They must add up exactly.
      bytes[0] += 255 - bytes.reduce((s, w) => s + w, 0);
      const four = [0, 1, 2, 3];
      joints.push(four.map((k) => (k < strongest.length ? jointNames.indexOf(strongest[k][0]) : 0)));
      weights.push(four.map((k) => bytes[k] ?? 0));
      return id;
    };
    const from = indices.length;
    mesh.triangles.forEach((t, i) => indices.push(...t.map((v) => corner(v, mesh.colors[i]))));
    if (piece) (pieces[piece] ??= [from, 0])[1] += indices.length - from;
  }
  if (positions.length > 65535) throw new Error('Too many points for one drawing.');

  // Points of one changeable colour lie side by side.
  const order = positions.map((_, i) => i).sort((a, b) => slots[a] - slots[b] || a - b);
  const place = new Uint16Array(order.length);
  order.forEach((was, i) => (place[was] = i));
  const flat = (list: readonly (readonly number[])[]) => order.flatMap((i) => list[i]);
  const ranges = Object.fromEntries(
    slotNames.flatMap((name, i) => {
      const count = slots.filter((s) => s === i + 1).length;
      const from = order.findIndex((was) => slots[was] === i + 1);
      return count ? [[name, { color: palette[name], from, count }]] : [];
    }),
  );
  const extras = {
    ...(Object.keys(ranges).length && { slots: ranges }),
    ...(Object.keys(pieces).length && { pieces }),
  };
  const position = buffers.add(new Float32Array(flat(positions)), 3, { target: VERTEX_DATA, bounds: true });
  const normal = buffers.add(Int8Array.from(flat(normals)), 4, { target: VERTEX_DATA, normalized: true });
  // NORMAL has to have three numbers; four bytes keep it aligned, so its view gets a stride instead.
  (buffers.accessors[normal] as { type: string }).type = 'VEC3';
  (buffers.bufferViews[normal] as { byteStride?: number }).byteStride = 4;
  const primitive = {
    attributes: {
      POSITION: position,
      NORMAL: normal,
      COLOR_0: buffers.add(Uint8Array.from(flat(colors)), 4, { target: VERTEX_DATA, normalized: true }),
      JOINTS_0: buffers.add(Uint8Array.from(flat(joints)), 4, { target: VERTEX_DATA }),
      WEIGHTS_0: buffers.add(Uint8Array.from(flat(weights)), 4, { target: VERTEX_DATA, normalized: true }),
    },
    indices: buffers.add(
      Uint16Array.from(indices, (i) => place[i]),
      1,
      { target: TRIANGLES },
    ),
    material: 0,
    ...(Object.keys(extras).length && { extras }),
  };
  return { primitive, points: positions.length, triangles: indices.length / 3 };
}

function animate(buffers: Buffers, { file, skeleton, foot, clips, compact = false }: Character) {
  const rig = new Rig(skeleton, foot);
  const jointNames = Object.keys(skeleton) as JointName[];
  return clips.map((clip) => {
    const frames = Math.max(LEAST_FRAMES, Math.round(clip.seconds * (compact ? 30 : 40)));
    const times = Float32Array.from({ length: frames + 1 }, (_, i) => (i / frames) * clip.seconds);
    const hasFeet = clip.pose(0).feet !== undefined;
    const moving = jointNames.filter(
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
    if (worst > 0.001) console.warn(`${file}, ${clip.name}: a leg is ${worst.toFixed(3)} too short.`);
    const input = buffers.add(times, 1, { bounds: true });
    const samplers: object[] = [{ input, output: buffers.add(new Float32Array(hips), 3) }];
    const channels: object[] = [{ sampler: 0, target: { node: jointNames.indexOf('hips'), path: 'translation' } }];
    for (const [name, values] of turns) {
      // A joint that rests all the time needs no track.
      if (compact && values.every((v, i) => Math.abs(v - (i % 4 === 3 ? 1 : 0)) < 1e-6)) continue;
      const output = compact
        ? buffers.add(
            Int16Array.from(values, (v) => Math.round(clamp(v, -1, 1) * 32767)),
            4,
            { normalized: true },
          )
        : buffers.add(new Float32Array(values), 4);
      channels.push({ sampler: samplers.length, target: { node: jointNames.indexOf(name), path: 'rotation' } });
      samplers.push({ input, output });
    }
    const { name, speed, loop } = clip;
    return { name, samplers, channels, extras: { loop, ...(speed && { speed }) } };
  });
}

export function bake(character: Character): void {
  const { file, name, skeleton, parts } = character;
  const buffers = new Buffers();
  const body = join(
    buffers,
    parts.filter((p) => p.ink),
    character,
  );
  const face = join(
    buffers,
    parts.filter((p) => !p.ink),
    character,
  );
  const animations = animate(buffers, character);
  const jointNames = Object.keys(skeleton) as JointName[];
  const at = (n: JointName) => skeleton[n]!.at;
  const inverse = new Float32Array(
    jointNames.flatMap((n) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...at(n).map((v) => -v), 1]),
  );
  const inverseBindMatrices = buffers.add(inverse, 16);

  const nodes: object[] = jointNames.map((n) => {
    const { parent } = skeleton[n]!;
    const from: Vec = parent ? at(parent) : [0, 0, 0];
    const children = jointNames.flatMap((o, i) => (skeleton[o]!.parent === n ? [i] : []));
    return { name: n, translation: at(n).map((v, i) => v - from[i]), ...(children.length && { children }) };
  });
  const first = nodes.length;
  nodes.push(
    { name: 'Body', mesh: 0, skin: 0 },
    { name: 'Face', mesh: 1, skin: 0 },
    { name, children: [0, first, first + 1] },
  );

  const packed = buffers.pack({
    asset: { version: '2.0', generator: 'APA ASHBE! tools/character' },
    scene: 0,
    scenes: [{ nodes: [first + 2] }],
    nodes,
    meshes: [
      { name: 'Body', primitives: [body.primitive] },
      { name: 'Face', primitives: [face.primitive] },
    ],
    materials: [{ name: 'Toon', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 } }],
    skins: [{ joints: jointNames.map((_, i) => i), skeleton: 0, inverseBindMatrices }],
    animations,
  });
  const out = new URL(file, OUT);
  mkdirSync(new URL('.', out), { recursive: true });
  writeFileSync(out, packed);
  console.log(
    `${file}: ${(packed.length / 1024).toFixed(0)} KB, ${body.triangles + face.triangles} triangles, ` +
      `${body.points + face.points} points, ${jointNames.length} joints, ${animations.length} clips.`,
  );
}
