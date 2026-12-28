import * as THREE from 'three';

const toonRamp = new THREE.DataTexture(new Uint8Array([135, 205, 255]), 3, 1, THREE.RedFormat);
toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter;
toonRamp.needsUpdate = true;

/** Shared by every figure and prop: toon light over vertex colours. */
export const skinMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });

/** The dark outline: the same shape, a little larger, seen from inside. */
export const inkMat = new THREE.MeshBasicMaterial({ color: 0x2a1626, side: THREE.BackSide });
inkMat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\n transformed += normalize(normal) * 0.028;',
  );
};

/** Shows where somebody runs behind a wall. */
const ghostMat = (color: number) =>
  new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false });

export const ghostPlayer = ghostMat(0xffd23c);
export const ghostRunner = ghostMat(0xff7d5c);
