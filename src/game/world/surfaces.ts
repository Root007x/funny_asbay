import * as THREE from 'three';
import { mulberry, type Rng } from '../core/random';

/**
 * What things are made of. Each surface is one grey layer of a single small texture: it only makes the colour of a
 * shape lighter or darker. `size`: how many units the pattern covers before it repeats.
 */
export const SURFACES = {
  plain: { size: 1 },
  plaster: { size: 6 },
  brick: { size: 1.9 },
  concrete: { size: 5 },
  asphalt: { size: 7 },
  tiles: { size: 2.4 },
  tin: { size: 1.5 },
  shutter: { size: 1.3 },
  wood: { size: 1.4 },
  earth: { size: 9 },
  paving: { size: 1.8 },
  /** Rows of windows, for houses too far away for real ones. */
  windows: { size: 6.2 },
} as const;
export type Surface = keyof typeof SURFACES;
export const SURFACE_NAMES = Object.keys(SURFACES) as Surface[];

/** Side of a layer in pixels. */
const SIDE = 256;
/** A pixel of this value leaves the colour as it is. */
const NEUTRAL = 170;

type Pattern = (u: number, v: number) => number;

/** Smooth noise from 0 to 1 that repeats after one unit; `cells` waves fit in it. */
function noise(rand: Rng, cellsU: number, cellsV = cellsU): Pattern {
  const grid = Float32Array.from({ length: cellsU * cellsV }, rand);
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = (u - Math.floor(u)) * cellsU;
    const y = (v - Math.floor(v)) * cellsV;
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [ease(x - i), ease(y - j)];
    const at = (a: number, b: number) => grid[(b % cellsV) * cellsU + (a % cellsU)];
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fx;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
    return top + (low - top) * fy;
  };
}

/** Several noises of finer and finer grain, about 0.5 on average. */
function cloudy(rand: Rng, cells: number, octaves: number): Pattern {
  const layers = Array.from({ length: octaves }, (_, i) => noise(rand, cells * 2 ** i));
  const sum = 2 - 2 ** (1 - octaves);
  return (u, v) => layers.reduce((total, layer, i) => total + layer(u, v) / 2 ** i, 0) / sum;
}

const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** The distance to the nearest edge of a cell, 0 to 0.5. */
const edge = (t: number) => {
  const f = t - Math.floor(t);
  return Math.min(f, 1 - f);
};

/** Each pattern returns a factor for the colour, 1 for no change. */
function patterns(rand: Rng): Record<Surface, Pattern> {
  const soft = cloudy(rand, 3, 5);
  const grain = noise(rand, 128);
  const fine = noise(rand, 64);
  const blotch = cloudy(rand, 4, 4);
  const streaks = noise(rand, 40, 3);
  const drips = noise(rand, 18, 2);
  const each = noise(rand, 16);
  /** One random value for each stone of a wall or floor. */
  const stone = (i: number, j: number) => each((i * 0.37 + j * 0.61) % 1, (i * 0.23 + j * 0.47) % 1);

  const bricks: Pattern = (u, v) => {
    const row = Math.floor(v * 8);
    const x = u * 4 + (row % 2) / 2;
    const gap = Math.min(edge(x) / 4, edge(v * 8) / 8);
    const mortar = 1 - step(0.004, 0.013, gap);
    const face = 0.86 + stone(Math.floor(x) % 4, row) * 0.3 + (grain(u, v) - 0.5) * 0.14;
    return face * (1 - mortar) + 1.24 * mortar;
  };
  return {
    plain: () => 1,
    plaster: (u, v) => {
      const stain = step(0.55, 0.85, streaks(u, v)) * 0.12 + step(0.6, 0.9, drips(u, v)) * 0.1;
      return 1.06 - stain + (soft(u, v) - 0.5) * 0.3 + (grain(u, v) - 0.5) * 0.05;
    },
    brick: bricks,
    concrete: (u, v) => {
      const joint = 1 - step(0.002, 0.008, Math.min(edge(u * 2) / 2, edge(v * 2) / 2));
      return 1 + (blotch(u, v) - 0.5) * 0.34 + (grain(u, v) - 0.5) * 0.12 - joint * 0.18;
    },
    asphalt: (u, v) => {
      const crack = 1 - step(0, 0.012, Math.abs(soft(u, v) - 0.5));
      const worn = (blotch(u, v) - 0.5) * 0.3;
      return 1 + worn + (grain(u, v) - 0.5) * 0.28 + (fine(u, v) - 0.5) * 0.12 - crack * 0.2;
    },
    tiles: (u, v) => {
      const [i, j] = [Math.floor(u * 4), Math.floor(v * 4)];
      const gap = 1 - step(0.004, 0.012, Math.min(edge(u * 4), edge(v * 4)) / 4);
      return 0.93 + stone(i, j) * 0.18 + (grain(u, v) - 0.5) * 0.1 - gap * 0.26 + (blotch(u, v) - 0.5) * 0.14;
    },
    tin: (u, v) => {
      const rust = step(0.56, 0.72, blotch(u, v)) * 0.28;
      return 1.02 + Math.sin(u * Math.PI * 2 * 9) * 0.17 - rust + (fine(u, v) - 0.5) * 0.08;
    },
    shutter: (u, v) => {
      const t = v * 9 - Math.floor(v * 9);
      return 0.84 + t * 0.32 - (t < 0.12 ? 0.28 : 0) + (drips(u, v) - 0.5) * 0.12;
    },
    wood: (u, v) => {
      const plank = Math.floor(v * 5);
      const rings = Math.sin((noise1(u, v, plank) + v * 5) * 26) * 0.05;
      const gap = 1 - step(0.004, 0.012, edge(v * 5) / 5);
      return 0.92 + stone(plank, 3) * 0.18 + rings + (streaks(v, u) - 0.5) * 0.16 - gap * 0.35;
    },
    earth: (u, v) => {
      const pebble = step(0.82, 0.92, fine(u, v)) * 0.12;
      return 1 + (soft(u, v) - 0.5) * 0.4 + (grain(u, v) - 0.5) * 0.12 + pebble;
    },
    paving: (u, v) => {
      // Bricks laid in pairs, each pair at a right angle to the next.
      const [x, y] = [u * 4, v * 4];
      const [i, j] = [Math.floor(x), Math.floor(y)];
      const upright = (i + j) % 2 === 0;
      const along = upright ? x * 2 : y * 2;
      const gap = 1 - step(0.02, 0.06, Math.min(edge(along) / 2, edge(x), edge(y)));
      return 0.9 + stone(i * 2 + Math.floor(along), j) * 0.24 + (grain(u, v) - 0.5) * 0.12 - gap * 0.3;
    },
    windows: (u, v) => {
      const [x, y] = [u * 3 - Math.floor(u * 3), v * 2 - Math.floor(v * 2)];
      const glass = x > 0.24 && x < 0.76 && y > 0.3 && y < 0.78;
      const shade = x > 0.18 && x < 0.82 && y > 0.78 && y < 0.84;
      const bar = Math.abs(x - 0.5) < 0.015 || Math.abs(y - 0.56) < 0.015;
      const lit = stone(Math.floor(u * 3), Math.floor(v * 2)) * 0.22;
      return shade ? 1.2 : glass && !bar ? 0.42 + lit : 1 + (soft(u, v) - 0.5) * 0.2 - (y < 0.03 ? 0.2 : 0);
    },
  };
  function noise1(u: number, v: number, plank: number) {
    return soft(u * 0.5 + plank * 0.31, v * 0.4) * 0.6;
  }
}

/** Paints all surfaces. About a megabyte on the graphics card, whatever is built with it. */
function paintSurfaces(): THREE.DataArrayTexture {
  const all = patterns(mulberry(7));
  const data = new Uint8Array(SIDE * SIDE * SURFACE_NAMES.length);
  let i = 0;
  for (const name of SURFACE_NAMES) {
    const pattern = all[name];
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++)
        data[i++] = Math.min(255, Math.max(0, pattern((x + 0.5) / SIDE, (y + 0.5) / SIDE) * NEUTRAL));
  }
  const texture = new THREE.DataArrayTexture(data, SIDE, SIDE, SURFACE_NAMES.length);
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** The one material of the whole street, and how to free it. */
export interface StreetMaterial {
  material: THREE.MeshLambertMaterial;
  dispose(): void;
}

/**
 * Colour per vertex, times the pattern of a surface, whose number is the fourth value of the colour. The pattern lies
 * in the world, not on the shapes, so nothing needs texture coordinates. Walls get darker toward the ground, as
 * splashed walls do, which also seats everything on it.
 */
export function createStreetMaterial(): StreetMaterial {
  const surfaces = paintSurfaces();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const sizes = SURFACE_NAMES.map((name) => SURFACES[name].size.toFixed(2));
  material.onBeforeCompile = (shader) => {
    shader.uniforms.surfaces = { value: surfaces };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nvarying vec3 vFacing;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 place = vec4(transformed, 1.0);
        vec3 facing = objectNormal;
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
          facing = mat3(instanceMatrix) * facing;
        #endif
        vPlace = (modelMatrix * place).xyz;
        vFacing = mat3(modelMatrix) * facing;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2DArray surfaces;
        varying vec3 vPlace;
        varying vec3 vFacing;
        const float SIZES[${sizes.length}] = float[${sizes.length}](${sizes.join(', ')});`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        int layer = int(vColor.a * 255.0 + 0.5);
        vec3 side = abs(vFacing);
        bool isFloor = side.y > max(side.x, side.z);
        vec2 spot = isFloor ? vPlace.xz : side.x > side.z ? vPlace.zy : vPlace.xy;
        diffuseColor.rgb *= texture(surfaces, vec3(spot / SIZES[layer], float(layer))).r * ${(255 / NEUTRAL).toFixed(3)};
        if (!isFloor) diffuseColor.rgb *= mix(vec3(0.72, 0.66, 0.62), vec3(1.0), smoothstep(-0.1, 0.9, vPlace.y));`,
      );
  };
  return {
    material,
    dispose() {
      surfaces.dispose();
      material.dispose();
    },
  };
}
