/**
 * Sculpts the politicians' heads: smooth surfaces instead of balls stuck together, written to public/models/heads.
 * The game swaps them in for the simple heads when they have arrived. Caricatures, not portraits.
 *
 *   npm run build:heads            all of them
 *   npm run build:heads -- apa     one
 *
 * A file: two shapes, the head (with the dark outline) and the fine things (without). Each is a count of points and of
 * corners (Uint32), then positions (Int16, 1/8192 of a unit), normals (Int8), colours (Uint8, sRGB) and the corners of
 * the triangles (Uint16), every block padded to four bytes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { mesh, paint, type Mesh } from './mesher.ts';
import { below, both, chain, cut, ellipsoid, flip, pair, shell, sphere, union, type Sdf, type Vec } from './sdf.ts';

interface Head {
  skin: string;
  /** Width and height of the skull, 1 for the usual. */
  wide: number;
  tall: number;
  /** Fullness of the cheeks and jaw, 0 to 1. */
  full: number;
  /** Size of the nose. */
  nose: number;
  lips: string;
  hair?: {
    color: string;
    /** The colour at the temples. */
    sides?: string;
    style: 'short' | 'parted' | 'swept' | 'high' | 'bald';
    /** How far the forehead reaches up, 0 the usual. */
    forehead?: number;
  };
  glasses?: { frame: string; thick: boolean };
  mustache?: string;
  beard?: { color: string; style: 'long' | 'full' | 'stubble' | 'goatee' };
  cap?: boolean;
  /** A sari over the head: cloth, border and the printed flowers. */
  veil?: { cloth: string; border: string; print: string };
  /** Lines of age beside the mouth and under the eyes. */
  old?: boolean;
}

const HEADS: Record<string, Head> = {
  // Obaidul Quader.
  neta: {
    ...{ skin: '#b9794c', wide: 1.08, tall: 1.02, full: 0.8, nose: 1.2, lips: '#8a453a', old: true },
    hair: { color: '#161015', style: 'swept', forehead: 0.03 },
    ...{ glasses: { frame: '#1a120e', thick: true }, mustache: '#4a3022' },
  },
  // Hasan Mahmud.
  chamcha: {
    ...{ skin: '#a86b45', wide: 0.99, tall: 1.06, full: 0.45, nose: 1.1, lips: '#834038', old: true },
    hair: { color: '#17121a', style: 'parted', forehead: 0.05 },
    glasses: { frame: '#c3cad3', thick: false },
  },
  // Asaduzzaman Khan.
  chakhor: {
    ...{ skin: '#8e5940', wide: 1.08, tall: 1, full: 0.85, nose: 1.3, lips: '#6f3330', old: true },
    hair: { color: '#bcb8c0', sides: '#d0cdd4', style: 'short', forehead: 0.06 },
    mustache: '#aaa5ad',
  },
  // Shamim Osman.
  mic: {
    ...{ skin: '#bd7c52', wide: 1.04, tall: 1.06, full: 0.55, nose: 1.28, lips: '#8c4a3e', old: true },
    hair: { color: '#141017', sides: '#8f8a93', style: 'swept' },
    mustache: '#1d161c',
  },
  // Mohammad A. Arafat.
  selfie: {
    ...{ skin: '#c48a64', wide: 1.06, tall: 1.02, full: 0.75, nose: 1.05, lips: '#99544a' },
    hair: { color: '#9d9aa3', sides: '#85818c', style: 'high' },
    beard: { color: '#a2745c', style: 'stubble' },
  },
  // Nasiruddin Patwary: swept black hair, a mustache and a short beard round the chin.
  patwari: {
    ...{ skin: '#b0734a', wide: 1.05, tall: 1.01, full: 0.6, nose: 1.1, lips: '#8d4a42' },
    hair: { color: '#120d12', style: 'swept' },
    ...{ mustache: '#171015', beard: { color: '#231a1e', style: 'goatee' } },
  },
  // Hasnat Abdullah: a round young face, short hair, a little hair on the chin.
  hasnat: {
    ...{ skin: '#b47950', wide: 1.08, tall: 1.02, full: 0.95, nose: 1.12, lips: '#94524a' },
    hair: { color: '#141014', style: 'short' },
    ...{ mustache: '#6e4636', beard: { color: '#6a4230', style: 'stubble' } },
  },
  // Dr Shafiqur Rahman.
  jamaat: {
    ...{ skin: '#c4855f', wide: 1.0, tall: 1.05, full: 0.45, nose: 1.35, lips: '#94504a', old: true },
    hair: { color: '#e2e0e4', style: 'bald' },
    ...{ mustache: '#efedf1', beard: { color: '#f4f2f6', style: 'long' }, cap: true },
  },
  // Mirza Fakhrul Islam Alamgir: thick grey hair combed back, thin glasses, a long face.
  fakhrul: {
    ...{ skin: '#b97f5a', wide: 0.99, tall: 1.07, full: 0.45, nose: 1.25, lips: '#8c4a42', old: true },
    hair: { color: '#bfbdc3', sides: '#cbc9cf', style: 'swept', forehead: 0.04 },
    glasses: { frame: '#8d939c', thick: false },
  },
  // Sheikh Hasina: a soft round face, parted grey hair, black glasses, a sea-green sari over her head.
  apa: {
    ...{ skin: '#c28a66', wide: 1.07, tall: 1, full: 0.9, nose: 1.05, lips: '#a8454e', old: true },
    hair: { color: '#8f8b93', style: 'parted' },
    glasses: { frame: '#141116', thick: true },
    veil: { cloth: '#58c4ae', border: '#e79ab4', print: '#e9fbf4' },
  },
};

// Where the game puts the eyes and the mouth; see figures/leaders.ts.
const EYE = 0.1;
/** The eyeballs are smaller than their spacing. */
const BALL = EYE * 0.82;
const EYE_X = EYE * 1.12;
const EYE_Y = 0.45;
const EYE_Z = 0.4;
const MOUTH_Y = 0.11;

interface Piece {
  mesh: Mesh;
  fine: boolean;
}

const box = (x: number, y0: number, y1: number, z0: number, z1: number): [Vec, Vec] => [
  [-x, y0, z0],
  [x, y1, z1],
];

function sculpt(head: Head): Piece[] {
  const { wide: w, tall: h, full, nose: n, skin } = head;
  const pieces: Piece[] = [];
  const add = (
    f: Sdf,
    [min, max]: [Vec, Vec],
    cell: number,
    color: string,
    { keep = 0.11, fine = false, colors }: { keep?: number; fine?: boolean; colors?: (m: Mesh) => void } = {},
  ) => {
    const m = mesh(f, min, max, cell, color, keep);
    colors?.(m);
    pieces.push({ mesh: m, fine });
  };
  const top = 0.4 + 0.47 * h;

  // ---- The face
  const skull = ellipsoid([0, 0.45, -0.02], [0.47 * w, 0.45 * h, 0.45]);
  const jaw = ellipsoid([0, 0.2, 0.08], [(0.29 + full * 0.1) * w, 0.2 + full * 0.04, 0.34]);
  const chin = sphere([0, 0.035, 0.27], 0.11 + full * 0.02);
  const cheeks = pair(sphere([0.24 * w, 0.25, 0.22], 0.13 + full * 0.07));
  const socket = pair(sphere([EYE_X, EYE_Y, 0.53], 0.096));
  const bridge = chain(
    [
      [0, 0.47, 0.41],
      [0, 0.3, 0.485],
    ],
    [0.028 * n, 0.047 * n],
  );
  const noseEnd = union(0.02, sphere([0, 0.29, 0.485], 0.058 * n), pair(sphere([0.052 * n, 0.27, 0.45], 0.037 * n)));
  const face = union(
    0.035,
    cut(0.05, union(0.12, skull, jaw, chin, cheeks), socket),
    union(0.03, bridge, noseEnd),
    // The bone over the eyes.
    pair(
      chain(
        [
          [0.03, 0.56, 0.39],
          [0.13, 0.585, 0.395],
          [0.24 * w, 0.55, 0.33],
        ],
        [0.028, 0.036, 0.022],
        0.03,
      ),
    ),
  );
  const ear = cut(
    0.015,
    ellipsoid([0.465 * w, 0.37, -0.02], [0.055, 0.125, 0.09]),
    ellipsoid([0.53 * w, 0.385, 0.01], [0.028, 0.075, 0.05]),
  );
  const neck = chain(
    [
      [0, -0.1, -0.02],
      [0, 0.2, -0.02],
    ],
    [0.17 * w, 0.18 * w],
  );
  const flesh = union(0.04, face, pair(ear), neck);
  add(flesh, box(0.62, -0.14, 0.94, -0.52, 0.6), 0.021, skin, {
    colors: (m) => {
      const beard = head.beard?.style === 'stubble' ? head.beard.color : null;
      if (beard) paint(m, beard, (x, y, z) => Math.max(y - (0.14 - x * x * 0.6), Math.abs(x) - 0.33, 0.2 - z), -1, 0);
    },
  });
  // Lids half over the eyes, which takes the doll out of them.
  add(
    pair(
      both(
        0.008,
        shell(ellipsoid([EYE_X, EYE_Y, EYE_Z], [BALL * 1.14, BALL * 1.14, BALL * 1.14]), 0, 0.02),
        below([0, EYE_Y + 0.028, 0], [0, -1, 0.15]),
        below([0, 0, EYE_Z + 0.02], [0, 0, -1]),
      ),
    ),
    box(0.25, 0.44, 0.6, 0.4, 0.54),
    0.011,
    skin,
    { keep: 0.25, fine: true },
  );
  // Lips round the mouth that the moods move.
  const lip = (y: number, r: number): Sdf =>
    chain(
      [
        [-0.095, y + (y > MOUTH_Y ? -0.035 : 0.02), 0.425],
        [0, y, 0.462],
        [0.095, y + (y > MOUTH_Y ? -0.035 : 0.02), 0.425],
      ],
      [0.008, r, 0.008],
    );
  add(
    union(0.01, lip(MOUTH_Y + 0.048, 0.019), lip(MOUTH_Y - 0.075, 0.027)),
    box(0.14, 0, 0.2, 0.36, 0.52),
    0.011,
    head.lips,
    {
      fine: true,
    },
  );
  if (head.old) {
    const line = darker(skin);
    const fold = chain(
      [
        [0.085, 0.265, 0.448],
        [0.15, 0.19, 0.43],
        [0.165, 0.1, 0.405],
      ],
      [0.004, 0.008, 0.004],
    );
    const bag = chain(
      [
        [0.055, 0.36, 0.437],
        [0.12, 0.34, 0.45],
        [0.19, 0.368, 0.415],
      ],
      [0.003, 0.007, 0.003],
    );
    add(pair(union(0.005, fold, bag)), box(0.24, 0.06, 0.4, 0.36, 0.49), 0.0085, line, { keep: 0.25, fine: true });
  }

  // ---- Hair
  const hair = head.hair;
  if (hair && hair.style !== 'bald') {
    const { style, color, sides, forehead = 0 } = hair;
    const lift = { short: 0.016, parted: 0.03, swept: 0.04, high: 0.052 }[style];
    const cap = ellipsoid([0, 0.47, -0.045], [0.47 * w + lift, 0.45 * h + lift, 0.45 + lift]);
    // The hairline: high on the forehead, down to the neck behind the ears.
    const hairline = below([0, 0.7 + forehead, 0.34], [0, 1, -1.05]);
    const offEars = pair(ellipsoid([0.47 * w, 0.36, 0], [0.12, 0.17, 0.14]));
    let shape: Sdf = cut(0.02, cap, hairline, offEars);
    const locks: Sdf[] = [];
    if (style === 'parted' || style === 'swept')
      locks.push(
        chain(
          [
            [0.23 * w, top - 0.07, 0.19],
            [0.02, top - 0.005, 0.21],
            [-0.27 * w, top - 0.1, 0.13],
          ],
          [0.05, style === 'swept' ? 0.095 : 0.066, 0.04],
          0.05,
        ),
      );
    if (style === 'high')
      locks.push(
        ellipsoid([-0.02, top + 0.02, 0.13], [0.29 * w, 0.13, 0.25]),
        chain(
          [
            [0.2, top, 0.12],
            [-0.06, top + 0.09, 0.24],
            [-0.24, top - 0.02, 0.1],
          ],
          [0.05, 0.085, 0.045],
          0.04,
        ),
      );
    if (locks.length) shape = union(0.045, shape, ...locks);
    add(shape, box(0.66, 0.14, top + 0.2, -0.62, 0.52), 0.023, color, {
      colors: (m) => {
        if (sides) paint(m, sides, (x, y, z) => Math.max(0.3 * w - Math.abs(x), y - 0.64, -0.2 - z), -1, 0);
      },
    });
  }

  // ---- A sari over the head
  if (head.veil) {
    const { cloth, border, print } = head.veil;
    const round = union(
      0.16,
      ellipsoid([0, 0.47, -0.075], [0.55 * w, 0.54 * h, 0.52]),
      ellipsoid([0, 0.07, -0.09], [0.6 * w, 0.3, 0.42]),
    );
    const opening = ellipsoid([0, 0.33, 0.55], [0.45 * w, 0.56, 0.43]);
    const veil = cut(0.02, shell(round, 0, 0.07), opening, below([0, -0.12, 0], [0, 1, 0]));
    add(veil, box(0.72, -0.16, top + 0.16, -0.64, 0.54), 0.024, cloth, {
      keep: 0.11,
      colors: (m) => {
        // The border along the edge round the face.
        paint(m, border, (x, y, z) => opening(x, y, z), -1, 0.055);
        const flowers: Vec[] = [
          [0.5, 0.62, 0],
          [-0.52, 0.5, -0.1],
          [0.38, 0.86, -0.2],
          [-0.33, 0.9, 0.0],
          [0.05, 0.98, -0.17],
          [0.56, 0.22, -0.18],
          [-0.55, 0.16, -0.15],
          [0.45, 0.02, 0.2],
          [-0.46, 0.05, 0.19],
          [0.0, 0.5, -0.6],
          [0.28, 0.2, -0.55],
          [-0.3, 0.68, -0.5],
          [0.36, 0.56, -0.46],
          [-0.2, 0.05, -0.52],
        ];
        for (const [fx, fy, fz] of flowers)
          paint(m, print, (x, y, z) => Math.hypot((x - fx * w) * 1.2, y - fy, z - fz), -1, 0.052);
      },
    });
  }

  // ---- A white knitted cap
  if (head.cap) {
    const dome = ellipsoid([0, 0.5, -0.04], [0.47 * w + 0.022, 0.45 * h + 0.045, 0.47]);
    const capShape = cut(0.015, shell(dome, 0, 0.022), below([0, top - 0.17, 0], [0, 1, -0.25]));
    add(capShape, box(0.58, 0.5, top + 0.14, -0.58, 0.54), 0.018, '#f6f4ea', {
      colors: (m) => {
        for (const y of [top - 0.1, top - 0.04, top + 0.02])
          paint(
            m,
            '#d5cfbb',
            (x, at) => Math.abs(at - y) - Math.abs(Math.sin(Math.atan2(x, 1) * 40)) * 0.012,
            -1,
            0.006,
          );
      },
    });
  }

  // ---- Beard and mustache
  if (head.mustache) {
    const half = chain(
      [
        [0.006, MOUTH_Y + 0.1, 0.485],
        [0.085, MOUTH_Y + 0.08, 0.465],
        [0.155, MOUTH_Y + 0.025, 0.41],
      ],
      [0.035, 0.03, 0.01],
      0.02,
    );
    add(pair(half), box(0.21, 0.08, 0.26, 0.34, 0.54), 0.012, head.mustache, { keep: 0.22 });
  }
  const beard = head.beard;
  if (beard && beard.style !== 'stubble') {
    const mouthRoom = ellipsoid([0, MOUTH_Y, 0.48], [0.12, 0.085, 0.16]);
    let shape: Sdf;
    if (beard.style === 'goatee')
      shape = union(
        0.03,
        both(0.02, shell(union(0.1, jaw, chin), 0.014, 0.018), ellipsoid([0, 0.02, 0.3], [0.17, 0.11, 0.2])),
        // The line along the jaw up to the ears.
        pair(
          chain(
            [
              [0.14, 0.01, 0.31],
              [0.3 * w, 0.09, 0.22],
              [0.39 * w, 0.24, 0.1],
            ],
            [0.035, 0.028, 0.018],
          ),
        ),
      );
    else {
      const along = both(
        0.02,
        shell(union(0.1, skull, jaw, chin, cheeks), 0.025, 0.035),
        below([0, 0.22, 0], [0, 1, -0.45]),
      );
      shape = union(
        0.07,
        along,
        ...(beard.style === 'long'
          ? [ellipsoid([0, -0.1, 0.27], [0.23, 0.24, 0.15]), ellipsoid([0, -0.31, 0.25], [0.14, 0.17, 0.11])]
          : []),
      );
    }
    add(cut(0.02, shape, mouthRoom), box(0.6, -0.52, 0.42, -0.1, 0.56), 0.023, beard.color);
  }

  // ---- Glasses
  if (head.glasses) {
    const { frame, thick } = head.glasses;
    const z = 0.555;
    const r = thick ? 0.0145 : 0.0075;
    const rim: Sdf = (x, y, at) => {
      const across = Math.abs(Math.abs(x) - EYE_X * 1.12) / 0.112;
      const up = Math.abs(y - EYE_Y) / 0.08;
      const ring = ((across ** 4 + up ** 4) ** 0.25 - 1) * 0.09;
      return Math.hypot(ring, at - z) - r;
    };
    const join = chain(
      [
        [-0.022, EYE_Y + 0.04, z],
        [0, EYE_Y + 0.052, z + 0.008],
        [0.022, EYE_Y + 0.04, z],
      ],
      [r * 0.9, r * 0.9, r * 0.9],
    );
    const temple = chain(
      [
        [EYE_X * 1.12 + 0.108, EYE_Y + 0.02, z],
        [0.45 * w, EYE_Y + 0.02, 0.29],
        // Under a sari they are not seen past the temple.
        head.veil ? [0.45 * w, EYE_Y + 0.02, 0.26] : [0.49 * w, EYE_Y - 0.02, 0.0],
      ],
      [r, r, r],
    );
    const all = union(0.008, rim, join, temple, flip(temple));
    add(all, box(0.6, EYE_Y - 0.12, EYE_Y + 0.12, -0.04, 0.6), 0.0085, frame, { keep: 0.17, fine: true });
  }
  return pieces;
}

/** The same colour in shadow. */
function darker(color: string): string {
  const n = Number.parseInt(color.slice(1), 16);
  const part = (shift: number) =>
    Math.round(((n >> shift) & 255) * 0.72)
      .toString(16)
      .padStart(2, '0');
  return `#${part(16)}${part(8)}${part(0)}`;
}

/** The pieces of one shape as the file wants them: a point for every colour it has. */
function pack(pieces: readonly Piece[]): Buffer {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const corners: number[] = [];
  for (const { mesh: m } of pieces) {
    const made = new Map<string, number>();
    m.triangles.forEach((triangle, i) => {
      const paintOf = m.colors[i];
      for (const p of triangle) {
        const key = `${p}|${paintOf}`;
        let id = made.get(key);
        if (id === undefined) {
          id = position.length / 3;
          made.set(key, id);
          position.push(...m.points[p].map((v) => Math.round(v * 8192)));
          normal.push(...m.normals[p].map((v) => Math.round(v * 127)));
          const n = Number.parseInt(paintOf.slice(1), 16);
          color.push((n >> 16) & 255, (n >> 8) & 255, n & 255);
        }
        corners.push(id);
      }
    });
  }
  if (position.length / 3 > 65535) throw new Error('Too many points for one shape.');
  const padded = (data: Int16Array | Int8Array | Uint8Array | Uint16Array) => {
    const out = Buffer.alloc(Math.ceil(data.byteLength / 4) * 4);
    out.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    return out;
  };
  return Buffer.concat([
    Buffer.from(new Uint32Array([position.length / 3, corners.length]).buffer),
    padded(new Int16Array(position)),
    padded(new Int8Array(normal)),
    padded(new Uint8Array(color)),
    padded(new Uint16Array(corners)),
  ]);
}

const OUT = 'public/models/heads';
mkdirSync(OUT, { recursive: true });
const wanted = process.argv.slice(2);
for (const [name, head] of Object.entries(HEADS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const pieces = sculpt(head);
  const file = Buffer.concat([pack(pieces.filter((p) => !p.fine)), pack(pieces.filter((p) => p.fine))]);
  writeFileSync(`${OUT}/${name}.bin`, file);
  const triangles = pieces.reduce((sum, p) => sum + p.mesh.triangles.length, 0);
  console.log(`${name}.bin: ${Math.round(file.length / 1024)} KB, ${triangles} triangles.`);
}
