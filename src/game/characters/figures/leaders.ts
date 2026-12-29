import * as THREE from 'three';
import { ball, pill, rbox, tube } from '../shapes';
import type { FigureSpec } from '../types';
import { leg, limb } from './limbs';

/** What makes one politician's cartoon face and clothes. These are caricatures, not portraits. */
interface Look {
  skin: string;
  /** Width and height of the head, 1 for the usual ball. */
  head: readonly [wide: number, tall: number];
  hair: {
    color: string;
    style: 'parted' | 'swept' | 'high' | 'short' | 'veil' | 'none';
    sides?: string;
  };
  brows: string;
  nose: number;
  /** Full cheeks and a soft chin. */
  chubby?: boolean;
  glasses?: { color: string; thick?: boolean; square?: boolean };
  mustache?: string;
  beard?: { color: string; style: 'long' | 'full' | 'chin' };
  /** A white knitted prayer cap. */
  cap?: boolean;
  lips?: string;
  shirt: string;
  /** Lines across the shirt. */
  checks?: string;
  tie?: string;
  /** Dots on the tie, and a folded cloth in the breast pocket. */
  dots?: string;
  pocket?: string;
  /** A jacket with sleeves, or a sleeveless vest, over the shirt. */
  coat?: { color: string; sleeves?: boolean };
  /** Sleeves of a sweater, where they are not of the shirt's cloth. */
  sleeve?: string;
  /** A sari instead of shirt and trousers: its colour, the border and the printed leaves. */
  sari?: readonly [cloth: string, border: string, print: string];
  trousers: string;
  shoe: string;
  /** How wide the body is, 1 for the usual. */
  girth: number;
  legLength: number;
  armLength: number;
}

function hairOn(p: FigureSpec, look: Look): void {
  const [w, h] = look.head;
  const { color, style, sides } = look.hair;
  const top = 0.4 + 0.47 * h;
  if (style === 'veil') {
    const [cloth, , print] = look.sari!;
    // The end of the sari over the head, with parted grey hair showing in front.
    p.head
      .add(ball(0.56, 22, 18), cloth, 0, 0.43, -0.13, { sx: w * 1.04, sy: h * 1.06 })
      .add(new THREE.TorusGeometry(0.475, 0.06, 8, 32), cloth, 0, 0.41, 0.23, { sx: w * 1.03, sy: h * 1.1 })
      .add(ball(0.27, 16, 12), color, 0.14, top - 0.1, 0.19, { sx: 1.15, sy: 0.46, rz: -0.42 })
      .add(ball(0.27, 16, 12), color, -0.14, top - 0.1, 0.19, { sx: 1.15, sy: 0.46, rz: 0.42 });
    for (const [x, y, z] of [
      [0.5, 0.75, -0.05],
      [-0.52, 0.66, -0.12],
      [0.2, 1.03, -0.1],
      [-0.28, 0.98, 0.05],
      [0.52, 0.25, -0.2],
      [-0.5, 0.2, -0.22],
    ])
      p.head.add(ball(0.05, 6, 5), print, x * w, y, z, { sy: 1.6 });
    return;
  }
  if (sides) for (const x of [-1, 1]) p.head.add(ball(0.18, 12, 10), sides, x * 0.355 * w, 0.49, -0.03, { sy: 1.2 });
  if (style === 'none') return;
  const short = style === 'short';
  p.head.add(ball(0.482, 22, 16), color, 0, short ? 0.55 : 0.58, -0.1, { sx: w * 0.99, sy: h * (short ? 0.76 : 0.84) });
  if (short) p.head.add(ball(0.24, 12, 10), color, 0, top - 0.09, 0.08, { sx: 1.3, sy: 0.4 });
  if (style === 'parted')
    p.head
      .add(ball(0.29, 16, 12), color, 0.12, top - 0.04, 0.13, { sx: 1.3, sy: 0.46, rz: -0.2 })
      .add(ball(0.19, 12, 10), color, -0.25, top - 0.09, 0.15, { sy: 0.55, rz: 0.5 });
  if (style === 'swept')
    p.head
      .add(ball(0.3, 16, 12), color, 0, top - 0.02, 0.04, { sx: 1.35, sy: 0.55 })
      .add(ball(0.21, 12, 10), color, 0.09, top + 0.03, 0.2, { sx: 1.35, sy: 0.55, rz: -0.3 });
  if (style === 'high')
    p.head
      .add(ball(0.31, 16, 12), color, 0, top + 0.02, 0.03, { sx: 1.25, sy: 0.72 })
      .add(ball(0.22, 12, 10), color, -0.07, top + 0.09, 0.19, { sx: 1.3, sy: 0.7, rz: 0.25 });
}

function faceOn(p: FigureSpec, look: Look): void {
  const [w, h] = look.head;
  const { eye, eyeY, eyeZ } = p;
  const top = 0.4 + 0.47 * h;
  // Nose with its wings, ears, eyelids and lips.
  p.head
    .add(pill(0.036 * look.nose, 0.12), look.skin, 0, eyeY - 0.09, 0.47, { rx: -0.25 })
    .add(ball(0.068 * look.nose, 12, 10), look.skin, 0, eyeY - 0.18, 0.49)
    .add(ball(0.038 * look.nose, 8, 6), look.skin, 0.06 * look.nose, eyeY - 0.195, 0.465)
    .add(ball(0.038 * look.nose, 8, 6), look.skin, -0.06 * look.nose, eyeY - 0.195, 0.465)
    .add(ball(0.09, 10, 8), look.lips ?? '#8c4a3c', 0, p.mouthY - 0.035, 0.425, { sy: 0.3, sz: 0.45 });
  for (const x of [-1, 1])
    p.head
      .add(ball(0.11, 12, 10), look.skin, x * 0.465 * w, 0.37, -0.02, { sx: 0.55, sy: 1.15 })
      .add(ball(eye * 0.86, 12, 8), look.skin, x * eye * 1.12, eyeY + eye * 0.5, eyeZ, { sy: 0.46, sz: 1.06 });
  if (look.chubby) {
    for (const x of [-1, 1]) p.head.add(ball(0.19, 14, 10), look.skin, x * 0.25 * w, 0.21, 0.24);
    p.head.add(ball(0.2, 14, 10), look.skin, 0, 0.04, 0.2, { sx: 1.35, sy: 0.7 });
  }
  if (look.glasses) {
    const { color, thick, square } = look.glasses;
    const z = eyeZ + eye * 1.3;
    const out = eye * 1.18;
    for (const x of [-1, 1]) {
      const rim = new THREE.TorusGeometry(eye * 1.15, thick ? 0.03 : 0.014, 6, square ? 4 : 24);
      if (square) rim.rotateZ(Math.PI / 4);
      const stretch = square ? { sx: 1.12, sy: 0.86 } : { sy: 0.9 };
      p.head.add(rim, color, x * out, eyeY, z, stretch);
      p.head.add(rbox(0.026, 0.026, z, 0.008), color, x * (out + eye * 1.15), eyeY + 0.025, z / 2);
    }
    p.head.add(rbox(eye * 0.4, 0.026, 0.026, 0.008), color, 0, eyeY + 0.035, z);
  }
  if (look.mustache)
    for (const x of [-1, 1])
      p.head.add(pill(0.038, 0.14), look.mustache, x * 0.095, p.mouthY + 0.055, 0.475, { rz: x * 1.35 });
  if (look.beard) {
    const { color, style } = look.beard;
    const chin = p.mouthY - 0.12;
    if (style === 'chin') p.head.add(ball(0.17, 14, 10), color, 0, chin - 0.02, 0.29, { sx: 1.35, sy: 0.6 });
    else p.head.add(ball(0.27, 18, 14), color, 0, chin - 0.03, 0.2, { sx: 1.4 * w, sy: 0.66 });
    for (const x of [-1, 1])
      p.head
        .add(ball(0.11, 10, 8), color, x * 0.31 * w, p.mouthY - 0.02, 0.26, { sy: 1.35 })
        .add(ball(0.085, 10, 8), color, x * 0.41 * w, p.mouthY + 0.14, 0.14, { sy: 1.8 });
    if (style === 'long')
      p.head
        .add(ball(0.25, 18, 14), color, 0, chin - 0.2, 0.23, { sx: 1.15, sy: 1.15, sz: 0.7 })
        .add(ball(0.15, 14, 10), color, 0, chin - 0.45, 0.22, { sy: 1.2, sz: 0.7 });
  }
  if (look.cap) {
    p.head
      .add(tube(0.33, 0.45, 0.24, 24), '#f4f1e6', 0, top - 0.03, -0.04, { rx: -0.1 })
      .add(ball(0.33, 18, 10), '#f4f1e6', 0, top + 0.08, -0.05, { sy: 0.42 });
    // The knitting.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      p.head.add(ball(0.024, 6, 4), '#cfc8b4', Math.sin(a) * 0.4, top - 0.02, Math.cos(a) * 0.4 - 0.04);
    }
  }
}

function body(p: FigureSpec, look: Look): void {
  const { shirt, coat, sari, girth, skin } = look;
  const wide = 0.68 * girth;
  const front = 0.235 * girth;
  p.torso.add(rbox(wide, 0.7, 0.46 * girth, 0.19), shirt, 0, 0.45, 0);
  if (girth > 1.1) p.torso.add(ball(0.4 * girth, 18, 14), shirt, 0, 0.3, 0.02, { sy: 0.85, sz: 0.8 });
  if (look.checks) {
    for (let i = 0; i < 4; i++)
      p.torso.add(rbox(wide * 1.01, 0.025, 0.47 * girth, 0.01), look.checks, 0, 0.2 + i * 0.16, 0);
    for (const x of [-0.3, -0.1, 0.1, 0.3])
      p.torso.add(rbox(0.025, 0.66, 0.47 * girth, 0.01), look.checks, x * girth, 0.45, 0);
  }
  if (sari) {
    const [cloth, border, print] = sari;
    p.torso
      .add(tube(0.4, 0.56, 0.5, 18), cloth, 0, -0.08, 0)
      .add(tube(0.565, 0.57, 0.08, 18), border, 0, -0.3, 0)
      .add(rbox(0.24, 0.86, 0.5 * girth, 0.08), cloth, 0.08, 0.46, 0.02, { rz: -0.55 })
      .add(rbox(0.05, 0.86, 0.52 * girth, 0.02), border, -0.05, 0.4, 0.02, { rz: -0.55 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      p.torso.add(ball(0.035, 6, 5), print, Math.sin(a) * 0.5, -0.1 - (i % 2) * 0.1, Math.cos(a) * 0.5, { sy: 1.5 });
    }
  } else if (coat) {
    for (const x of [-1, 1])
      p.torso.add(rbox(wide * 0.39, 0.68, 0.5 * girth, 0.1), coat.color, x * wide * 0.33, 0.46, 0.01);
    p.torso.add(rbox(wide * 0.96, 0.68, 0.14, 0.06), coat.color, 0, 0.46, -0.2 * girth);
    for (let i = 0; i < 3; i++) p.torso.add(ball(0.022), '#c9a227', wide * 0.19, 0.56 - i * 0.15, 0.26 * girth);
  } else {
    for (let i = 0; i < 4; i++) p.torso.add(ball(0.022), '#b9b9b9', 0, 0.68 - i * 0.14, front + 0.005);
  }
  if (look.tie)
    p.torso
      .add(ball(0.05, 8, 6), look.tie, 0, 0.74, front + 0.02)
      .add(rbox(0.09, 0.42, 0.04, 0.02), look.tie, 0, 0.5, front + 0.02);
  if (look.dots)
    for (let i = 0; i < 5; i++)
      p.torso.add(ball(0.013, 6, 4), look.dots, i % 2 ? 0.022 : -0.022, 0.65 - i * 0.08, front + 0.045);
  if (look.pocket) p.torso.add(rbox(0.11, 0.05, 0.03, 0.01), look.pocket, -wide * 0.3, 0.6, 0.262 * girth);
  // The two points of a collar.
  if (!sari)
    for (const x of [-1, 1])
      p.torso.add(rbox(0.19, 0.07, 0.12, 0.03), shirt, x * 0.11, 0.8, front - 0.05, { rz: x * 0.45 });
  if (!sari) p.torso.add(rbox(wide * 0.92, 0.2, 0.44 * girth, 0.08), look.trousers, 0, 0.04, 0);
  const sleeve = look.sleeve ?? (coat?.sleeves ? coat.color : (sari?.[0] ?? shirt));
  limb(p.armL, sleeve, skin, look.armLength, 0.105);
  limb(p.armR, sleeve, skin, look.armLength, 0.105);
  const below = sari?.[0] ?? look.trousers;
  leg(p.legL, below, skin, look.legLength, 0.12, look.shoe);
  leg(p.legR, below, skin, look.legLength, 0.12, look.shoe);
}

function leader(p: FigureSpec, look: Look): void {
  const [w, h] = look.head;
  // Small, lifelike eyes and a big head: the face is what has to be known from afar.
  p.eye = 0.1;
  p.eyeScale = 0.82;
  p.eyeY = 0.45;
  p.eyeZ = 0.4;
  p.mouthY = 0.11;
  p.headScale = 1.32;
  p.mouthScale = 0.66;
  p.brow = look.brows;
  p.shoulder = [0.34 * look.girth + 0.1, 0.66];
  p.neck = 0.84;
  p.head.add(ball(0.47, 28, 22), look.skin, 0, 0.4, 0, { sx: w, sy: h });
  hairOn(p, look);
  faceOn(p, look);
  body(p, look);
}

const BLACK_HAIR = '#141017';
const PANJABI = '#fbf8ef';
const VEST = '#17161c';

/** Obaidul Quader: black hair combed back, heavy black glasses, a mustache, suit and dotted tie. */
export function buildNeta(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#b57a50', head: [1.1, 1], nose: 1.25, chubby: true, brows: '#1d1510' },
    ...{ girth: 1.24, legLength: 0.42, armLength: 0.46 },
    hair: { color: BLACK_HAIR, style: 'swept' },
    ...{ glasses: { color: '#17120f', thick: true, square: true }, mustache: '#3a2418' },
    ...{ shirt: '#ffffff', tie: '#6e3b22', dots: '#e8d8b0', pocket: '#f4f1e6', coat: { color: VEST, sleeves: true } },
    ...{ trousers: VEST, shoe: '#0f0d12' },
  });
}

/** Hasan Mahmud: parted black hair, thin silver glasses, a grey suit and maroon tie. */
export function buildChamcha(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#a96e48', head: [0.98, 1.07], nose: 1.15, brows: '#1a1418' },
    ...{ girth: 1.05, legLength: 0.66, armLength: 0.62 },
    hair: { color: BLACK_HAIR, style: 'parted' },
    glasses: { color: '#b9c0c9' },
    ...{ shirt: '#ffffff', tie: '#8a2743', coat: { color: '#4a4a55', sleeves: true } },
    ...{ trousers: '#4a4a55', shoe: '#1d1420' },
  });
}

/** Asaduzzaman Khan: short white hair, a small grey mustache, black vest, and his glass of tea. */
export function buildChakhor(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#8d5a40', head: [1.1, 1], nose: 1.3, chubby: true, brows: '#8d8890' },
    ...{ girth: 1.25, legLength: 0.4, armLength: 0.48 },
    hair: { color: '#b4b0b8', style: 'short', sides: '#c8c5cc' },
    ...{ mustache: '#a5a0a8', shirt: PANJABI, coat: { color: VEST }, trousers: PANJABI, shoe: '#2e2a3a' },
  });
  p.armR
    .add(tube(0.1, 0.075, 0.2, 10), '#d5efff', 0, -0.56, 0.16)
    .add(tube(0.092, 0.08, 0.13, 10), '#b4581c', 0, -0.545, 0.16);
}

/** Shamim Osman: black hair grey at the sides, a black mustache, black vest, the loudspeaker on his back. */
export function buildMic(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#bd7c52', head: [1.06, 1.05], nose: 1.3, brows: '#19131a' },
    ...{ girth: 1.2, legLength: 0.36, armLength: 0.42 },
    hair: { color: BLACK_HAIR, style: 'swept', sides: '#8f8a93' },
    ...{ mustache: '#1d161c', shirt: PANJABI, coat: { color: VEST }, trousers: PANJABI, shoe: '#111018' },
  });
  p.torso
    .add(rbox(0.46, 0.42, 0.26, 0.06), '#4b4f5c', 0, 0.46, -0.44)
    .add(tube(0.34, 0.07, 0.4, 16), '#ff4438', 0.44, 0.86, -0.46, { rx: -0.5, rz: -0.7 });
}

/** Mohammad A. Arafat: swept silver hair, a full face, a checked shirt and the phone on a stick. */
export function buildSelfie(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#c48a64', head: [1.06, 1.02], nose: 1.1, chubby: true, brows: '#4a444c' },
    ...{ girth: 1.14, legLength: 0.6, armLength: 0.54 },
    hair: { color: '#9d9aa3', style: 'high', sides: '#85818c' },
    ...{ shirt: '#dce8f4', checks: '#3f6492', trousers: '#2b3450', shoe: '#1d1420' },
  });
  p.armL
    .add(tube(0.025, 0.025, 0.9, 6), '#d8dbe4', 0, -1.0, 0)
    .add(rbox(0.24, 0.05, 0.42, 0.02), '#15151f', 0, -1.46, 0)
    .add(rbox(0.2, 0.01, 0.36, 0.005), '#7be0ff', 0, -1.43, 0);
}

/** Nasiruddin Patwary: thick black hair, a short full beard, a white panjabi. */
export function buildPatwari(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#a86b45', head: [1.03, 1.02], nose: 1.15, brows: '#120d12' },
    ...{ girth: 1.08, legLength: 0.55, armLength: 0.54 },
    hair: { color: BLACK_HAIR, style: 'parted' },
    ...{ mustache: '#171116', beard: { color: '#1b141a', style: 'full' } },
    ...{ shirt: PANJABI, trousers: PANJABI, shoe: '#1d1420' },
  });
}

/** Hasnat Abdullah: a young round face, hair brushed up, a chin beard, pink shirt and a lanyard. */
export function buildHasnat(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#b5784e', head: [1.06, 1.03], nose: 1.1, chubby: true, brows: '#140e12' },
    ...{ girth: 1.08, legLength: 0.6, armLength: 0.56 },
    hair: { color: BLACK_HAIR, style: 'high' },
    ...{ mustache: '#2a1d20', beard: { color: '#241a1e', style: 'chin' } },
    ...{ shirt: '#f4d3cd', checks: '#dfaaa4', trousers: '#2b2b35', shoe: '#3b2418' },
  });
  for (const x of [-1, 1]) p.torso.add(rbox(0.05, 0.46, 0.03, 0.01), '#16141c', x * 0.1, 0.55, 0.26, { rz: x * 0.4 });
  p.torso.add(rbox(0.16, 0.2, 0.04, 0.02), '#ffffff', 0, 0.26, 0.27);
}

/** Dr Shafiqur Rahman: a knitted cap, a long white beard, a cream vest over a white panjabi. */
export function buildJamaat(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#c4855f', head: [1.02, 1.04], nose: 1.35, brows: '#e6e3e8' },
    ...{ girth: 1.16, legLength: 0.52, armLength: 0.52 },
    hair: { color: '#e4e2e6', style: 'none', sides: '#dedbe0' },
    ...{ mustache: '#efedf1', beard: { color: '#f4f2f6', style: 'long' }, cap: true },
    ...{ shirt: PANJABI, coat: { color: '#e9cfa8' }, trousers: PANJABI, shoe: '#3b2418' },
  });
}

/** Sheikh Hasina: black glasses, parted grey hair, a printed sea-green sari drawn over the head. */
export function buildApa(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#c08a66', head: [1.1, 1], nose: 1.15, chubby: true, brows: '#6d6870', lips: '#a94f55' },
    ...{ girth: 1.2, legLength: 0.42, armLength: 0.46 },
    hair: { color: '#a19da5', style: 'veil' },
    glasses: { color: '#131016', thick: true, square: true },
    sari: ['#58c4ae', '#e79ab4', '#e9fbf4'],
    ...{ sleeve: '#f6f4ee', shirt: '#58c4ae', trousers: '#58c4ae', shoe: '#3b2418' },
  });
}

/** Mirza Fakhrul Islam Alamgir: grey hair combed back, thin glasses, a grey suit and pale blue tie. */
export function buildFakhrul(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#b97f5a', head: [0.99, 1.07], nose: 1.25, brows: '#77727a' },
    ...{ girth: 1.02, legLength: 0.6, armLength: 0.56 },
    hair: { color: '#b9b7bd', style: 'swept' },
    glasses: { color: '#9aa0a8' },
    ...{ shirt: '#ffffff', tie: '#8fb8dc', coat: { color: '#8f9299', sleeves: true } },
    ...{ trousers: '#8f9299', shoe: '#1d1420' },
  });
}

/** A boy of the student wing: brushed-up hair, a red check shirt, jeans. */
export function buildChatro(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#a96c41', head: [0.94, 1.02], nose: 0.9, brows: '#140e12' },
    ...{ girth: 0.88, legLength: 0.55, armLength: 0.54 },
    hair: { color: BLACK_HAIR, style: 'high' },
    ...{ shirt: '#d9534a', checks: '#8f2f2f', trousers: '#31476b', shoe: '#e8e8e8' },
  });
}

/** A man of the youth wing: black vest over a white panjabi, a thick mustache. */
export function buildJubo(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#94602f', head: [1.08, 0.98], nose: 1.1, chubby: true, brows: '#140e12' },
    ...{ girth: 1.16, legLength: 0.48, armLength: 0.5 },
    hair: { color: BLACK_HAIR, style: 'short' },
    ...{ mustache: '#171116', shirt: PANJABI, coat: { color: VEST }, trousers: PANJABI, shoe: '#3b2418' },
  });
}

/** A father, a mother and their child, out for a walk. */
export function buildAbba(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#a96c41', head: [1, 1.02], nose: 1.05, brows: '#140e12' },
    ...{ girth: 1.02, legLength: 0.55, armLength: 0.54 },
    hair: { color: BLACK_HAIR, style: 'parted' },
    ...{ mustache: '#171116', shirt: '#6fa8d8', trousers: '#3a3a46', shoe: '#1d1420' },
  });
}

export function buildAmma(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#c98d5a', head: [1, 1], nose: 0.9, brows: '#2a1d20', lips: '#b5404f' },
    ...{ girth: 1, legLength: 0.5, armLength: 0.5 },
    hair: { color: BLACK_HAIR, style: 'veil' },
    sari: ['#c2304a', '#ffd23c', '#ffe9b0'],
    ...{ shirt: '#c2304a', trousers: '#c2304a', shoe: '#3b2418' },
  });
}

export function buildKhoka(p: FigureSpec): void {
  leader(p, {
    ...{ skin: '#c98d5a', head: [1.1, 1], nose: 0.75, chubby: true, brows: '#2a1d20' },
    ...{ girth: 0.95, legLength: 0.45, armLength: 0.46 },
    hair: { color: BLACK_HAIR, style: 'short' },
    ...{ shirt: '#ffd23c', trousers: '#2f7fd0', shoe: '#e8e8e8' },
  });
  // Small eyes would make a small man of him.
  p.eyeScale = 1.1;
  p.mouthScale = 0.8;
}
