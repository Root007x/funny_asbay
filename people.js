// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is chasing and tagging still funny after five minutes?
// Date: 2026-12-28
// Shape helpers, then the cartoon people: each is a small rig of merged, vertex-coloured
// parts, moved by AnimationMixer clips written here in code.
'use strict';

// ---- Shapes -----------------------------------------------------------------------------
/** A box with soft edges. */
function rbox(w, h, d, r = 0.08) {
  r = Math.min(r, w / 2, h / 2, d / 2) * 0.999;
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
    let len = 0;
    for (let k = 0; k < 3; k++) {
      const s = Math.sign(v[k]) || 1, edge = Math.abs(v[k]) > half[k] * 0.9;
      c[k] = s * (half[k] - r); v[k] = edge ? s * r : 0; len += v[k] * v[k];
    }
    len = Math.sqrt(len) || 1;
    for (let k = 0; k < 3; k++) v[k] /= len;
    p.setXYZ(i, c[0] + v[0] * r, c[1] + v[1] * r, c[2] + v[2] * r);
    n.setXYZ(i, v[0], v[1], v[2]);
  }
  return g;
}
const ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
const tube = (r1, r2, h, seg = 12) => new THREE.CylinderGeometry(r1, r2, h, seg);
const pill = (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg);

/** Collects coloured shapes and merges them into one geometry, so a figure is few draw calls. */
class Parts {
  constructor() { this.list = []; }
  /** Adds a shape at x, y, z; o may hold rx ry rz (turn) and sx sy sz (stretch). */
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1)));
    this.list.push([g, new THREE.Color(color)]);
    return this;
  }
  build() {
    let n = 0;
    for (const [g] of this.list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let at = 0;
    for (const [g, c] of this.list) {
      pos.set(g.attributes.position.array, at * 3); nor.set(g.attributes.normal.array, at * 3);
      const m = g.attributes.position.count;
      for (let i = 0; i < m; i++) { col[(at + i) * 3] = c.r; col[(at + i) * 3 + 1] = c.g; col[(at + i) * 3 + 2] = c.b; }
      at += m; g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }
}

// ---- Materials ----------------------------------------------------------------------------
const toonRamp = new THREE.DataTexture(new Uint8Array([135, 205, 255]), 3, 1, THREE.RedFormat);
toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter; toonRamp.needsUpdate = true;
const skinMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp });
const inkMat = new THREE.MeshBasicMaterial({ color: 0x2a1626, side: THREE.BackSide });
inkMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n transformed += normalize(normal) * 0.028;');
};
function ghostMat(color) { // shows where somebody runs behind a wall
  return new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false });
}
const ghostPlayer = ghostMat(0xffd23c), ghostRunner = ghostMat(0xff7d5c);

// ---- The cast -------------------------------------------------------------------------------
const INK = '#23151f', WHITE = '#fffaf0';
/** name: shown under the figure. gait: its running clip. pace: its share of npc_speed. */
const CAST = {
  player: { name: 'ঝাড়ু ভাই', gait: 'run', pace: 1, leg: 0.5, voice: 1 },
  neta: { name: 'পাতি নেতা', gait: 'waddle', pace: 0.93, leg: 0.42, voice: 0.7 },
  chamcha: { name: 'চামচা', gait: 'flail', pace: 1.02, leg: 0.66, voice: 1.45 },
  chakhor: { name: 'চা-খোর', gait: 'hop', pace: 0.97, leg: 0.4, voice: 0.95 },
  mic: { name: 'মাইক ভাই', gait: 'stomp', pace: 1.0, leg: 0.36, voice: 0.85, zig: 1 },
  selfie: { name: 'সেলফি ভাই', gait: 'sprint', pace: 1.12, leg: 0.6, voice: 1.2 },
  guard: { name: 'গেটকিপার', gait: 'stomp', pace: 1, leg: 0.5, voice: 0.55 }, // events only
};
const BUILD = {
  player(p) {
    const skin = '#b87a48';
    p.torso.add(rbox(0.72, 0.62, 0.5, 0.2), '#ffd21f', 0, 0.4, 0)
      .add(rbox(0.5, 0.1, 0.52, 0.05), '#ff8a1f', 0, 0.42, 0.01)
      .add(tube(0.36, 0.42, 0.14, 14), '#1c6fd1', 0, 0.09, 0).add(tube(0.42, 0.46, 0.12, 14), '#f4f4ff', 0, -0.03, 0)
      .add(tube(0.46, 0.49, 0.14, 14), '#1c6fd1', 0, -0.15, 0).add(rbox(0.2, 0.16, 0.14, 0.05), '#0f4f9e', 0, 0.12, 0.38);
    p.head.add(ball(0.5, 18, 14), skin, 0, 0.42, 0, { sy: 0.96 })
      .add(ball(0.1), skin, 0.49, 0.38, 0).add(ball(0.1), skin, -0.49, 0.38, 0)
      .add(ball(0.51, 16, 8), '#1d1420', 0, 0.55, -0.08, { sy: 0.86 })
      .add(tube(0.515, 0.525, 0.15, 18), '#e2283c', 0, 0.66, 0).add(tube(0.52, 0.522, 0.04, 18), WHITE, 0, 0.66, 0)
      .add(rbox(0.1, 0.34, 0.06, 0.03), '#e2283c', 0.12, 0.52, -0.54, { rz: 0.4 }).add(rbox(0.1, 0.3, 0.06, 0.03), '#e2283c', -0.08, 0.5, -0.55, { rz: -0.4 })
      .add(new THREE.ConeGeometry(0.13, 0.34, 7), '#1d1420', 0.02, 1.02, 0.05, { rx: 0.5 }).add(new THREE.ConeGeometry(0.11, 0.3, 7), '#1d1420', -0.15, 0.98, 0, { rz: 0.5 })
      .add(new THREE.ConeGeometry(0.11, 0.3, 7), '#1d1420', 0.18, 0.98, 0, { rz: -0.5 }).add(ball(0.1), '#a5663a', 0, 0.36, 0.5);
    limb(p.armL, '#ffd21f', skin, 0.5, 0.1); limb(p.armR, '#ffd21f', skin, 0.5, 0.1);
    leg(p.legL, skin, skin, 0.5, 0.1, '#7a3b1c'); leg(p.legR, skin, skin, 0.5, 0.1, '#7a3b1c');
    p.eye = 0.17; p.eyeY = 0.44; p.shoulder = [0.4, 0.58]; p.neck = 0.68;
  },
  neta(p) { // a round belly, a big moustache, a shiny head
    const skin = '#a66a3f';
    p.torso.add(ball(0.62, 18, 14), '#fbf6ea', 0, 0.4, 0.06, { sy: 0.92 }).add(tube(0.5, 0.62, 0.42, 16), '#fbf6ea', 0, 0.02, 0.02)
      .add(ball(0.64, 16, 12), '#7b3fa0', 0.17, 0.44, 0.0, { sx: 0.78, sy: 0.84, sz: 0.97 }).add(ball(0.64, 16, 12), '#7b3fa0', -0.17, 0.44, 0.0, { sx: 0.78, sy: 0.84, sz: 0.97 })
      .add(new THREE.TorusGeometry(0.3, 0.035, 6, 16), '#ffc93c', 0, 0.72, 0.28, { rx: 1.1 })
      .add(ball(0.07), '#ffc93c', 0, 0.5, 0.68);
    p.head.add(ball(0.48, 18, 14), skin, 0, 0.4, 0, { sx: 1.08 }).add(ball(0.2), skin, 0, 0.12, 0.2, { sx: 1.7 })
      .add(ball(0.46, 14, 8), '#3a2a30', 0, 0.34, -0.12, { sx: 1.16, sy: 0.72 })
      .add(ball(0.13), '#955c35', 0, 0.34, 0.5).add(ball(0.1), skin, 0.52, 0.36, 0).add(ball(0.1), skin, -0.52, 0.36, 0)
      .add(pill(0.09, 0.22), INK, 0.17, 0.2, 0.5, { rz: 1.25 }).add(pill(0.09, 0.22), INK, -0.17, 0.2, 0.5, { rz: -1.25 })
      .add(ball(0.08), INK, 0.34, 0.27, 0.42).add(ball(0.08), INK, -0.34, 0.27, 0.42);
    limb(p.armL, '#fbf6ea', skin, 0.44, 0.13); limb(p.armR, '#fbf6ea', skin, 0.44, 0.13);
    leg(p.legL, WHITE, skin, 0.42, 0.14, '#3b2418'); leg(p.legR, WHITE, skin, 0.42, 0.14, '#3b2418');
    p.eye = 0.16; p.eyeY = 0.5; p.mouthY = 0.06; p.shoulder = [0.6, 0.62]; p.neck = 0.86;
  },
  chamcha(p) { // thin and tall with a giant spoon on his back
    const skin = '#c98d5a';
    p.torso.add(rbox(0.46, 0.8, 0.34, 0.14), '#ff6fa8', 0, 0.46, 0).add(rbox(0.12, 0.66, 0.02, 0.01), '#d43f7d', 0, 0.48, 0.175)
      .add(rbox(0.48, 0.1, 0.36, 0.04), '#5a3218', 0, 0.08, 0).add(tube(0.1, 0.12, 0.26), skin, 0, 0.94, 0)
      .add(tube(0.05, 0.06, 1.45, 8), '#c9d3de', 0.05, 0.75, -0.27, { rz: -0.25 })
      .add(ball(0.32, 14, 10), '#dfe7ef', 0.29, 1.68, -0.3, { sy: 1.3, sz: 0.3, rz: -0.25 }).add(ball(0.22, 12, 8), '#aeb9c6', 0.29, 1.68, -0.22, { sy: 1.3, sz: 0.2, rz: -0.25 });
    p.head.add(ball(0.4, 16, 14), skin, 0, 0.42, 0, { sy: 1.2 }).add(ball(0.13), skin, 0.42, 0.42, 0, { sx: 0.6 }).add(ball(0.13), skin, -0.42, 0.42, 0, { sx: 0.6 })
      .add(ball(0.41, 14, 8), '#2a1a14', 0.1, 0.7, -0.05, { sy: 0.62, rz: -0.25 }).add(ball(0.41, 14, 8), '#2a1a14', -0.1, 0.7, -0.05, { sy: 0.62, rz: 0.25 })
      .add(pill(0.055, 0.2), '#b07242', 0, 0.4, 0.42, { rx: -0.3 }).add(rbox(0.2, 0.13, 0.05, 0.02), WHITE, 0, 0.1, 0.4);
    limb(p.armL, '#ff6fa8', skin, 0.66, 0.075); limb(p.armR, '#ff6fa8', skin, 0.66, 0.075);
    leg(p.legL, '#7a5230', skin, 0.66, 0.085, '#23202a'); leg(p.legR, '#7a5230', skin, 0.66, 0.085, '#23202a');
    p.eye = 0.17; p.eyeY = 0.5; p.mouthY = 0.18; p.shoulder = [0.28, 0.78]; p.neck = 1.0;
  },
  chakhor(p) { // a monkey cap, a long tube lungi and a glass of tea
    const skin = '#94602f';
    p.torso.add(rbox(0.68, 0.6, 0.46, 0.18), WHITE, 0, 0.46, 0).add(rbox(0.24, 0.66, 0.5, 0.06), '#d9343f', -0.24, 0.5, 0).add(rbox(0.08, 0.67, 0.51, 0.03), WHITE, -0.24, 0.5, 0)
      .add(tube(0.38, 0.4, 0.16, 14), '#1f9a6b', 0, 0.14, 0).add(tube(0.4, 0.42, 0.07, 14), '#f7d774', 0, 0.03, 0)
      .add(tube(0.42, 0.45, 0.16, 14), '#1f9a6b', 0, -0.08, 0).add(tube(0.45, 0.46, 0.07, 14), '#f7d774', 0, -0.19, 0);
    p.head.add(ball(0.47, 18, 14), skin, 0, 0.4, 0).add(ball(0.52, 18, 14), '#ff7a1a', 0, 0.44, -0.09)
      .add(new THREE.TorusGeometry(0.4, 0.085, 8, 20), '#e85d04', 0, 0.38, 0.27).add(ball(0.17), '#ffe08a', 0, 1.0, -0.08)
      .add(ball(0.12), '#7d4f24', 0, 0.32, 0.49);
    limb(p.armL, skin, skin, 0.48, 0.1); limb(p.armR, skin, skin, 0.48, 0.1);
    p.armR.add(tube(0.1, 0.075, 0.2, 10), '#d5efff', 0, -0.56, 0.16).add(tube(0.092, 0.08, 0.13, 10), '#b4581c', 0, -0.545, 0.16);
    leg(p.legL, '#1f9a6b', skin, 0.4, 0.13, '#2e6fd8'); leg(p.legR, '#1f9a6b', skin, 0.4, 0.13, '#2e6fd8');
    p.eye = 0.16; p.eyeY = 0.44; p.shoulder = [0.4, 0.64]; p.neck = 0.74;
  },
  mic(p) { // short and square, under a loudspeaker horn
    const skin = '#b5743f';
    p.torso.add(rbox(0.92, 0.66, 0.6, 0.18), '#18a7b5', 0, 0.36, 0).add(rbox(0.94, 0.12, 0.62, 0.05), '#ffe14d', 0, 0.34, 0)
      .add(rbox(0.5, 0.46, 0.3, 0.06), '#4b4f5c', 0, 0.46, -0.42).add(tube(0.04, 0.04, 1.3, 8), '#5c606e', 0, 1.1, -0.44);
    p.head.add(rbox(0.86, 0.78, 0.78, 0.3), skin, 0, 0.36, 0).add(rbox(0.9, 0.3, 0.82, 0.14), '#2b1a1f', 0, 0.68, -0.05)
      .add(ball(0.13), '#9d6130', 0, 0.28, 0.42).add(rbox(0.5, 0.09, 0.08, 0.04), '#2b1a1f', 0, 0.16, 0.4)
      .add(tube(0.52, 0.1, 0.62, 18), '#ff4438', 0, 1.18, 0.08, { rx: 1.45 }).add(tube(0.44, 0.44, 0.05, 18), '#ffd9a8', 0, 1.215, 0.37, { rx: 1.45 })
      .add(ball(0.1), '#8a1f18', 0, 1.22, 0.4).add(tube(0.14, 0.14, 0.24, 12), '#4b4f5c', 0, 1.13, -0.3, { rx: 1.45 });
    limb(p.armL, '#18a7b5', skin, 0.4, 0.13); limb(p.armR, '#18a7b5', skin, 0.4, 0.13);
    leg(p.legL, '#3d3a55', skin, 0.36, 0.15, '#111018'); leg(p.legR, '#3d3a55', skin, 0.36, 0.15, '#111018');
    p.eye = 0.16; p.eyeY = 0.42; p.eyeZ = 0.36; p.mouthY = 0.06; p.shoulder = [0.54, 0.52]; p.neck = 0.7;
  },
  selfie(p) { // a wave of hair, sunglasses and a phone on a stick
    const skin = '#d29a68';
    p.torso.add(rbox(0.58, 0.68, 0.4, 0.16), '#e8343c', 0, 0.42, 0).add(rbox(0.2, 0.62, 0.42, 0.05), WHITE, 0, 0.44, 0.01)
      .add(rbox(0.46, 0.56, 0.28, 0.12), '#2c63d6', 0, 0.46, -0.32).add(rbox(0.32, 0.2, 0.08, 0.04), '#ffd23c', 0, 0.36, -0.47);
    p.head.add(ball(0.46, 18, 14), skin, 0, 0.4, 0, { sy: 1.02 }).add(ball(0.47, 14, 10), '#38160f', 0, 0.48, -0.1, { sy: 0.92 })
      .add(ball(0.3, 14, 10), '#6a2a14', 0, 0.94, 0.14, { sx: 1.2, sy: 0.9 }).add(ball(0.24, 12, 10), '#8a3a18', 0, 1.14, 0.3).add(ball(0.15, 10, 8), '#a64a1e', 0, 1.24, 0.48)
      .add(rbox(0.36, 0.16, 0.08, 0.05), '#14121c', 0.2, 0.74, 0.38, { rx: -0.6 }).add(rbox(0.36, 0.16, 0.08, 0.05), '#14121c', -0.2, 0.74, 0.38, { rx: -0.6 })
      .add(ball(0.09), '#b87c4c', 0, 0.34, 0.47);
    limb(p.armL, '#e8343c', skin, 0.54, 0.09); limb(p.armR, '#e8343c', skin, 0.54, 0.09);
    p.armL.add(tube(0.025, 0.025, 0.9, 6), '#d8dbe4', 0, -1.0, 0).add(rbox(0.24, 0.05, 0.42, 0.02), '#15151f', 0, -1.46, 0).add(rbox(0.2, 0.01, 0.36, 0.005), '#7be0ff', 0, -1.43, 0);
    leg(p.legL, '#33508f', skin, 0.6, 0.1, WHITE); leg(p.legR, '#33508f', skin, 0.6, 0.1, WHITE);
    p.eye = 0.17; p.eyeY = 0.44; p.shoulder = [0.34, 0.66]; p.neck = 0.8;
  },
};
BUILD.guard = p => { // a peaked cap, a moustache like handlebars and a whistle
  const skin = '#9c6238', cloth = '#b79a5b';
  p.torso.add(rbox(0.94, 0.86, 0.56, 0.2), cloth, 0, 0.46, 0).add(rbox(0.97, 0.13, 0.6, 0.05), '#5a2f17', 0, 0.16, 0).add(rbox(0.2, 0.15, 0.05, 0.03), '#ffd23c', 0, 0.16, 0.31)
    .add(rbox(0.13, 0.95, 0.05, 0.02), '#5a2f17', 0.02, 0.5, 0.29, { rz: 0.62 }).add(ball(0.07), '#ffd23c', 0.26, 0.6, 0.29).add(ball(0.07), '#e2283c', 0.26, 0.45, 0.29)
    .add(rbox(0.3, 0.09, 0.36, 0.04), '#e2283c', 0.46, 0.88, 0).add(rbox(0.3, 0.09, 0.36, 0.04), '#e2283c', -0.46, 0.88, 0);
  p.head.add(rbox(0.82, 0.84, 0.76, 0.34), skin, 0, 0.36, 0).add(tube(0.62, 0.44, 0.3, 18), '#0b5a61', 0, 0.88, -0.02).add(tube(0.45, 0.45, 0.13, 18), '#e2283c', 0, 0.7, 0)
    .add(rbox(0.66, 0.06, 0.34, 0.03), '#1d1420', 0, 0.66, 0.44, { rx: 0.28 }).add(ball(0.1), '#ffd23c', 0, 0.9, 0.52).add(ball(0.13), '#85502c', 0, 0.28, 0.42)
    .add(pill(0.075, 0.34), INK, 0.24, 0.17, 0.42, { rz: 1.35 }).add(pill(0.075, 0.34), INK, -0.24, 0.17, 0.42, { rz: -1.35 }).add(pill(0.055, 0.16), INK, 0.5, 0.3, 0.38, { rz: 0.25 }).add(pill(0.055, 0.16), INK, -0.5, 0.3, 0.38, { rz: -0.25 });
  limb(p.armL, cloth, skin, 0.56, 0.13); limb(p.armR, cloth, skin, 0.56, 0.13); leg(p.legL, '#6e5a30', skin, 0.5, 0.14, '#1d1420'); leg(p.legR, '#6e5a30', skin, 0.5, 0.14, '#1d1420');
  p.eye = 0.14; p.eyeY = 0.44; p.eyeZ = 0.35; p.mouthY = 0.02; p.shoulder = [0.56, 0.7]; p.neck = 0.92;
};
function limb(p, sleeve, skin, len, r) {
  p.add(pill(r * 1.15, len * 0.4), sleeve, 0, -len * 0.25, 0).add(pill(r * 0.85, len * 0.55), skin, 0, -len * 0.62, 0).add(ball(r * 1.45, 10, 8), skin, 0, -len - 0.03, 0);
}
function leg(p, cloth, skin, len, r, shoe) {
  p.add(pill(r, Math.max(0.02, len - r * 1.6)), cloth, 0, -len * 0.45, 0).add(rbox(r * 2.5, 0.15, 0.42, 0.07), shoe, 0, -len + 0.075, 0.08);
}
function broomParts() {
  const b = new Parts().add(tube(0.045, 0.045, 1.25, 8), '#a5642a', 0, 0.35, 0).add(tube(0.11, 0.07, 0.2, 10), '#e2283c', 0, 1.0, 0).add(tube(0.115, 0.115, 0.05, 10), '#ffd23c', 0, 1.03, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) / 4;
    b.add(new THREE.ConeGeometry(0.1, 0.95, 6), i % 2 ? '#f0c264' : '#dba23f', a * 0.26, 1.45 - Math.abs(a) * 0.06, (i % 3 - 1) * 0.06, { rz: Math.PI - a * 0.42 });
  }
  return b;
}

// ---- Clips: values are spread evenly over the clip ---------------------------------------
function clip(name, dur, tracks, smooth = true) {
  return new THREE.AnimationClip(name, dur, Object.entries(tracks).map(([k, v]) => {
    const t = new THREE.NumberKeyframeTrack(k, v.map((_, i) => dur * i / (v.length - 1)), v);
    if (smooth) t.setInterpolation(THREE.InterpolateSmooth);
    return t;
  }));
}
const TAU = Math.PI * 2;
const CLIPS = {
  idle: clip('idle', 1.6, { 'hips.position[y]': [0, 0.05, 0], 'armL.rotation[z]': [0.25, 0.35, 0.25], 'armR.rotation[z]': [-0.25, -0.35, -0.25], 'head.rotation[z]': [-0.05, 0.05, -0.05] }),
  run: clip('run', 0.42, { 'legL.rotation[x]': [1.2, -1.2, 1.2], 'legR.rotation[x]': [-1.2, 1.2, -1.2], 'armL.rotation[x]': [-1.3, 1.2, -1.3], 'armL.rotation[z]': [0.4, 0.4], 'armR.rotation[x]': [0.5, -1.0, 0.5], 'armR.rotation[z]': [-0.4, -0.4], 'hips.position[y]': [0, 0.16, 0, 0.16, 0], 'hips.rotation[x]': [0.26, 0.26], 'hips.rotation[z]': [-0.08, 0.08, -0.08], 'head.rotation[z]': [0.1, -0.1, 0.1] }),
  waddle: clip('waddle', 0.44, { 'legL.rotation[x]': [0.9, -0.9, 0.9], 'legR.rotation[x]': [-0.9, 0.9, -0.9], 'armL.rotation[z]': [1.5, 0.8, 1.5], 'armR.rotation[z]': [-0.8, -1.5, -0.8], 'hips.rotation[z]': [-0.32, 0.32, -0.32], 'hips.rotation[x]': [-0.12, -0.12], 'hips.position[y]': [0, 0.14, 0, 0.14, 0], 'torso.scale[x]': [1.08, 0.94, 1.08, 0.94, 1.08], 'torso.scale[y]': [0.92, 1.08, 0.92, 1.08, 0.92] }),
  flail: clip('flail', 0.36, { 'legL.rotation[x]': [1.35, -1.35, 1.35], 'legR.rotation[x]': [-1.35, 1.35, -1.35], 'armL.rotation[x]': [-2.9, -2.9], 'armR.rotation[x]': [-2.9, -2.9], 'armL.rotation[z]': [-0.6, 0.9, -0.6], 'armR.rotation[z]': [-0.9, 0.6, -0.9], 'hips.rotation[x]': [0.34, 0.34], 'hips.position[y]': [0, 0.2, 0, 0.2, 0], 'head.rotation[z]': [0.25, -0.25, 0.25] }),
  hop: clip('hop', 0.34, { 'legL.rotation[x]': [0.7, -0.7, 0.7], 'legR.rotation[x]': [-0.7, 0.7, -0.7], 'armL.rotation[x]': [-0.5, -0.5], 'armL.rotation[z]': [-0.25, -0.25], 'armR.rotation[x]': [-1.7, -2.0, -1.7], 'armR.rotation[z]': [-0.5, -0.5], 'hips.position[y]': [0, 0.3, 0], 'hips.rotation[y]': [0.25, -0.25, 0.25], 'hips.rotation[x]': [0.15, 0.15] }),
  stomp: clip('stomp', 0.4, { 'legL.rotation[x]': [1, -1, 1], 'legR.rotation[x]': [-1, 1, -1], 'armL.rotation[x]': [-1.6, 1.4, -1.6], 'armR.rotation[x]': [1.4, -1.6, 1.4], 'armL.rotation[z]': [0.35, 0.35], 'armR.rotation[z]': [-0.35, -0.35], 'hips.rotation[z]': [-0.2, 0.2, -0.2], 'hips.position[y]': [0, 0.12, 0, 0.12, 0], 'head.rotation[y]': [0.4, -0.4, 0.4] }),
  sprint: clip('sprint', 0.32, { 'legL.rotation[x]': [1.4, -1.4, 1.4], 'legR.rotation[x]': [-1.4, 1.4, -1.4], 'armL.rotation[x]': [-1.9, -2.1, -1.9], 'armL.rotation[z]': [0.2, 0.2], 'armR.rotation[x]': [1.5, 1.7, 1.5], 'armR.rotation[z]': [-0.3, -0.3], 'hips.rotation[x]': [0.55, 0.55], 'head.rotation[x]': [-0.4, -0.4], 'hips.position[y]': [0, 0.12, 0, 0.12, 0] }),
  peek: clip('peek', 2.8, { 'hips.position[y]': [-0.12, 0.12, 0.12, -0.12], 'head.rotation[y]': [0, 0.7, -0.7, 0.5, 0], 'armL.rotation[x]': [-1.9, -1.9], 'armR.rotation[x]': [-1.9, -1.9], 'armL.rotation[z]': [-0.45, -0.45], 'armR.rotation[z]': [0.45, 0.45] }),
  shock: clip('shock', 0.5, { 'hips.position[y]': [0, 0.75, 0.3, 0], 'armL.rotation[z]': [0.3, 2.5, 2.3, 2.4], 'armR.rotation[z]': [-0.3, -2.5, -2.3, -2.4], 'legL.rotation[z]': [0, 0.6, 0.2, 0], 'legR.rotation[z]': [0, -0.6, -0.2, 0], 'head.scale[y]': [1, 1.25, 1.1, 1.1] }),
  whistle: clip('whistle', 1.4, { 'armL.rotation[x]': [0.7, 0.7], 'armR.rotation[x]': [0.7, 0.7], 'armL.rotation[z]': [-0.3, -0.3], 'armR.rotation[z]': [0.3, 0.3], 'head.rotation[z]': [-0.25, 0.25, -0.25], 'head.rotation[x]': [-0.3, -0.3], 'hips.rotation[z]': [0.06, -0.06, 0.06], 'legR.rotation[x]': [0, -0.4, 0, -0.4, 0] }),
  sip: clip('sip', 1.8, { 'armR.rotation[x]': [-1.2, -2.2, -2.2, -1.2], 'armR.rotation[z]': [0.35, 0.5, 0.5, 0.35], 'head.rotation[x]': [0, -0.25, -0.25, 0], 'armL.rotation[z]': [0.9, 0.9], 'hips.position[y]': [0, 0.04, 0] }),
  tired: clip('tired', 0.6, { 'legL.rotation[x]': [0.7, -0.7, 0.7], 'legR.rotation[x]': [-0.7, 0.7, -0.7], 'hips.rotation[x]': [0.6, 0.7, 0.6], 'armL.rotation[x]': [-0.7, -0.4, -0.7], 'armR.rotation[x]': [-0.4, -0.7, -0.4], 'head.rotation[z]': [0.3, -0.3, 0.3], 'hips.position[y]': [0, 0.06, 0, 0.06, 0] }),
  // caught: four ways to overreact
  faint: clip('faint', 2.1, { 'tilt.rotation[x]': [0, 0, -0.35, -1.5, -1.35, -1.52, -1.52, -1.52, -1.52], 'tilt.position[y]': [0, 0.3, 0.2, 0.3, 0.55, 0.3, 0.3, 0.3, 0.3], 'armR.rotation[x]': [-2.4, -2.4, -2.4, -1, 0, 0, 0, 0, 0], 'armL.rotation[z]': [0.4, 1.4, 1.5, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6], 'legL.rotation[x]': [0, 0, 0, -1.2, 0, -1.1, 0, -0.5, 0], 'legR.rotation[x]': [0, 0, 0, -0.4, -1.1, 0, -0.9, 0, 0] }),
  beg: clip('beg', 2.1, { 'tilt.position[y]': [0, 0.5, -0.3, -0.3, -0.3, -0.3, -0.3], 'legL.rotation[x]': [0, 0, 1.45, 1.45, 1.45, 1.45, 1.45], 'legR.rotation[x]': [0, 0, 1.45, 1.45, 1.45, 1.45, 1.45], 'armL.rotation[x]': [-3, -3, -1.7, -2.4, -1.7, -2.4, -1.7], 'armR.rotation[x]': [-3, -3, -1.7, -2.4, -1.7, -2.4, -1.7], 'armL.rotation[z]': [0, 0, -0.45, -0.45, -0.45, -0.45, -0.45], 'armR.rotation[z]': [0, 0, 0.45, 0.45, 0.45, 0.45, 0.45], 'hips.rotation[x]': [0, 0, 0.1, 0.9, 0.1, 0.9, 0.1] }),
  fly: clip('fly', 2.1, { 'tilt.position[y]': [0, 3.2, 6.4, 9.8, 13.5, 18, 24], 'tilt.rotation[z]': [0, 2.2, 4.4, 6.6, 8.8, 11, 13.2], 'tilt.rotation[x]': [0, 1, 2, 3, 4, 5, 6], 'armL.rotation[z]': [2.4, 1.2, 2.4, 1.2, 2.4, 1.2, 2.4], 'armR.rotation[z]': [-1.2, -2.4, -1.2, -2.4, -1.2, -2.4, -1.2], 'legL.rotation[x]': [1, -1, 1, -1, 1, -1, 1], 'legR.rotation[x]': [-1, 1, -1, 1, -1, 1, -1] }, false),
  twirl: clip('twirl', 2.1, { 'tilt.rotation[y]': [0, TAU * 1.4, TAU * 2.5, TAU * 3.2, TAU * 3.5, TAU * 3.5], 'tilt.rotation[z]': [0, 0.25, -0.3, 0.35, 0.1, 0], 'armL.rotation[z]': [1.6, 1.6, 1.5, 1.2, 0.8, 0.6], 'armR.rotation[z]': [-1.6, -1.6, -1.5, -1.2, -0.8, -0.6], 'hips.position[y]': [0, 0.1, 0, 0.1, -0.35, -0.4], 'legL.rotation[x]': [0, 0.3, -0.3, 0, -1.4, -1.5], 'legR.rotation[x]': [0, -0.3, 0.3, 0, -1.4, -1.5] }, false),
  // the random events' people
  orate: clip('orate', 1.1, { 'armR.rotation[x]': [-2.4, -1.5, -2.7, -1.6, -2.4], 'armL.rotation[z]': [0.6, 1.4, 0.5, 1.2, 0.6], 'head.rotation[z]': [-0.15, 0.15, -0.15], 'hips.rotation[y]': [-0.35, 0.35, -0.35], 'hips.position[y]': [0, 0.08, 0, 0.08, 0] }),
  weep: clip('weep', 0.7, { 'armL.rotation[x]': [-2.3, -2.5, -2.3], 'armR.rotation[x]': [-2.3, -2.5, -2.3], 'armL.rotation[z]': [-0.5, -0.5], 'armR.rotation[z]': [0.5, 0.5], 'hips.rotation[x]': [0.25, 0.42, 0.25], 'hips.position[y]': [-0.04, 0.05, -0.04], 'head.rotation[z]': [-0.2, 0.2, -0.2] }),
  salute: clip('salute', 1.6, { 'armR.rotation[x]': [-2.5, -2.6, -2.5], 'armR.rotation[z]': [0.35, 0.35], 'armL.rotation[z]': [0.12, 0.12], 'hips.position[y]': [0, 0.03, 0], 'head.rotation[y]': [-0.4, 0.4, -0.4] }),
  sneak: clip('sneak', 0.9, { 'legL.rotation[x]': [0.9, -0.7, 0.9], 'legR.rotation[x]': [-0.7, 0.9, -0.7], 'armL.rotation[x]': [-1.4, -1.1, -1.4], 'armR.rotation[x]': [-1.1, -1.4, -1.1], 'hips.rotation[x]': [0.45, 0.45], 'hips.position[y]': [-0.12, 0.1, -0.12, 0.1, -0.12], 'head.rotation[y]': [0.6, -0.6, 0.6] }),
  snap: clip('snap', 1.2, { 'armL.rotation[x]': [-1.7, -1.7], 'armR.rotation[x]': [-1.7, -1.7], 'armL.rotation[z]': [-0.35, -0.35], 'armR.rotation[z]': [0.35, 0.35], 'hips.position[y]': [-0.1, 0.08, -0.1], 'hips.rotation[z]': [0.12, -0.12, 0.12] }),
  // the player, laid over the run
  swing: clip('swing', 0.42, { 'tilt.rotation[y]': [0.6, -1.2, -4.2, -5.9, -TAU], 'armR.rotation[x]': [-1.9, -1.5, -1.45, -1.45, -0.8], 'armR.rotation[z]': [-0.5, -0.7, -0.7, -0.6, -0.3], 'broom.rotation[x]': [1.6, 2.9, 3.1, 3.0, 0.9], 'armL.rotation[z]': [1.5, 1.7, 1.7, 1.5, 0.6], 'hips.position[y]': [0, 0.2, 0.3, 0.15, 0] }, false),
  cheer: clip('cheer', 0.75, { 'hips.position[y]': [0, 0.7, 0.1, 0.5, 0], 'armR.rotation[x]': [-2.6, -3.1, -2.7, -3.1, -2.6], 'armL.rotation[x]': [-2.6, -3.1, -2.7, -3.1, -2.6], 'hips.rotation[z]': [0.25, -0.25, 0.25, -0.25, 0], 'broom.rotation[x]': [2.9, 3.1, 2.9, 3.1, 2.9], 'armL.rotation[z]': [0.4, 0.4], 'armR.rotation[z]': [-0.4, -0.4] }),
};
const REACTIONS = ['faint', 'beg', 'fly', 'twirl'];

// ---- Faces ------------------------------------------------------------------------------------
const FACES = { // eye size, pupil size, mouth width and height, brow lift and tilt
  calm: [1, 1, 0.8, 0.22, 0, 0], sly: [0.8, 1.15, 0.7, 0.2, -0.02, 0.35], shock: [1.55, 0.55, 1.1, 1.5, 0.22, -0.3],
  scared: [1.35, 0.7, 1.35, 1.15, 0.14, -0.55], innocent: [1.12, 1.35, 0.35, 0.4, 0.16, -0.2], dizzy: [1.45, 0.45, 1.2, 1.3, 0.1, -0.6],
  angry: [1.05, 0.95, 1.1, 0.55, -0.05, 0.5], happy: [1.1, 1.2, 1.5, 0.95, 0.1, -0.05],
};
const geoCache = {};
function geosFor(kind) {
  if (geoCache[kind]) return geoCache[kind];
  const p = { eye: 0.16, eyeY: 0.42, eyeZ: 0.38, mouthY: 0.12 };
  for (const k of ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) p[k] = new Parts();
  BUILD[kind](p);
  const g = { spec: p };
  for (const k of ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) g[k] = p[k].build();
  g.eyeWhite = new Parts().add(ball(p.eye, 14, 12), '#ffffff').build();
  g.pupil = new Parts().add(ball(p.eye * 0.5, 10, 8), '#1a0f14').add(ball(p.eye * 0.16, 6, 5), '#ffffff', p.eye * 0.2, p.eye * 0.22, p.eye * 0.38).build();
  g.brow = new Parts().add(pill(0.04, 0.2, 6), INK, 0, 0, 0, { rz: Math.PI / 2 }).build();
  g.mouth = new Parts().add(ball(0.14, 14, 10), '#5b0f1e', 0, 0, 0, { sz: 0.55 }).add(ball(0.09, 10, 8), '#ff6b7d', 0, -0.06, 0.035, { sz: 0.6, sy: 0.6 }).add(rbox(0.18, 0.05, 0.05, 0.02), '#ffffff', 0, 0.085, 0.05).build();
  const h = CAST[kind].leg;
  g.ghost = new Parts().add(pill(0.36, h + 0.5, 8), '#ffffff', 0, (h + 1) / 2, 0).add(ball(0.46, 12, 8), '#ffffff', 0, h + p.neck + 0.42, 0).build();
  if (kind === 'player') g.broom = broomParts().build();
  return (geoCache[kind] = g);
}

/** One cartoon person: root stands on the ground facing +z; play(name) blends to a clip. */
class Person {
  constructor(kind, shadows) {
    this.kind = kind; this.cast = CAST[kind];
    const g = geosFor(kind), s = g.spec;
    const node = (name, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
    const skin = (geo, parent, ink = true) => {
      const m = new THREE.Mesh(geo, skinMat); m.castShadow = shadows; m.renderOrder = 2; parent.add(m);
      if (ink) { const o = new THREE.Mesh(geo, inkMat); o.renderOrder = 2; parent.add(o); }
      return m;
    };
    this.root = new THREE.Group();
    this.tilt = node('tilt', this.root);
    const base = node('base', this.tilt, 0, this.cast.leg, 0);
    this.hips = node('hips', base);
    skin(g.torso, node('torso', this.hips));
    this.head = node('head', this.hips, 0, s.neck, 0); skin(g.head, this.head);
    for (const [n, sx] of [['L', 1], ['R', -1]]) {
      skin(g['arm' + n], node('arm' + n, this.hips, sx * s.shoulder[0], s.shoulder[1], 0));
      skin(g['leg' + n], node('leg' + n, base, sx * 0.17, 0, 0));
    }
    this.eyes = [1, -1].map(sx => {
      const e = new THREE.Group(); e.position.set(sx * s.eye * 1.12, s.eyeY, s.eyeZ); this.head.add(e);
      const w = skin(g.eyeWhite, e); w.castShadow = false;
      const pu = skin(g.pupil, e, false); pu.position.z = s.eye * 0.72; pu.castShadow = false;
      const b = skin(g.brow, this.head, false); b.position.set(sx * s.eye * 1.2, s.eyeY + s.eye * 1.35, s.eyeZ + 0.06); b.castShadow = false;
      return { e, pu, b, sx, by: b.position.y };
    });
    this.mouth = skin(g.mouth, this.head, false); this.mouth.position.set(0, s.mouthY, s.eyeZ + 0.07); this.mouth.castShadow = false;
    if (g.broom) { const hand = this.hips.getObjectByName('armR'); this.broom = node('broom', hand, 0, -0.53, 0.02); this.broom.rotation.x = 0.5; skin(g.broom, this.broom); }
    this.ghost = new THREE.Mesh(g.ghost, kind === 'player' ? ghostPlayer : ghostRunner); this.ghost.renderOrder = 1; this.ghost.visible = false; this.root.add(this.ghost);
    this.height = this.cast.leg + s.neck + (kind === 'mic' ? 1.75 : kind === 'selfie' ? 1.4 : 1.1);
    this.mixer = new THREE.AnimationMixer(this.root); this.actions = {}; this.now = ''; this.over = null;
    this.face = [...FACES.calm]; this.want = FACES.calm; this.blink = 1; this.lookX = 0;
  }
  action(name) { return this.actions[name] || (this.actions[name] = this.mixer.clipAction(CLIPS[name])); }
  /** Blends the whole body to a clip. */
  play(name, fade = 0.12, once = false, speed = 1) {
    const a = this.action(name);
    a.timeScale = speed;
    if (this.now === name && !once) return;
    if (this.now && this.now !== name) this.action(this.now).fadeOut(fade);
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    a.setEffectiveWeight(1); if (fade && this.now) a.fadeIn(fade); a.play(); this.now = name;
  }
  /** Lays a one-shot clip over whatever the body is doing. */
  overlay(name, dur) {
    if (this.over) this.over.a.stop();
    const a = this.action(name); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.timeScale = CLIPS[name].duration / dur; a.setEffectiveWeight(40); a.play();
    this.over = { a, left: dur };
  }
  mood(name) { this.want = FACES[name]; }
  update(dt) {
    if (this.over) { this.over.left -= dt; if (this.over.left <= 0) { this.over.a.stop(); this.over = null; } }
    this.mixer.update(dt);
    const f = this.face, k = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < 6; i++) f[i] += (this.want[i] - f[i]) * k;
    this.blink -= dt; const shut = this.blink < 0.1 && this.want[0] < 1.3 ? 0.12 : 1; if (this.blink < 0) this.blink = 1.5 + ((this.root.position.x * 7.3 % 2) + 2) % 2;
    for (const { e, pu, b, sx, by } of this.eyes) {
      e.scale.set(f[0], f[0] * shut, f[0]); pu.scale.setScalar(f[1]); pu.position.x = this.lookX * 0.05;
      b.position.y = by + f[4] + (f[0] - 1) * 0.16; b.rotation.z = sx * f[5];
    }
    this.mouth.scale.set(f[2], f[3], 1);
  }
}
