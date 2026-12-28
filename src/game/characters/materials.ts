import * as THREE from 'three';

const toonRamp = new THREE.DataTexture(new Uint8Array([135, 205, 255]), 3, 1, THREE.RedFormat);
toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter;
toonRamp.needsUpdate = true;

/** Shared by every figure and prop: toon light over vertex colours. */
export const skinMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });

/** The outline's thickness, in units. */
const INK_WIDTH = 0.028;

/** width: a shader expression for the share of the usual thickness at a point. */
function inkMaterial(declare: string, width: string): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color: 0x2a1626, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      declare +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n transformed += normalize(normal) * ${INK_WIDTH} * ${width};`,
      );
  };
  // Without it the renderer takes both kinds for the same program.
  material.customProgramCacheKey = () => width;
  return material;
}

/** The dark outline: the same shape, a little larger, seen from inside. */
export const inkMat = inkMaterial('', '1.0');

/**
 * For models from files. They are drawn by their own programs, so a material shared with the simple figures would be
 * switched back and forth in every frame. Their fourth colour value is the outline's thickness.
 */
export const modelSkinMat = skinMat.clone();
export const modelInkMat = inkMaterial('attribute vec4 color;\n', 'color.a');

/** Shows where somebody runs behind a wall. */
const ghostMat = (color: number) =>
  new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false });

export const ghostPlayer = ghostMat(0xffd23c);
export const ghostRunner = ghostMat(0xff7d5c);
