import { ball, pill, tube } from '../../characters/shapes';
import { box, rod } from '../kit/shapes';
import type { Place, StreetBuilder } from '../StreetBuilder';

/** Where the stages stand, and where each speaker stands on them. ry: which way they face. */
export const STAGES = [
  { x: 10, z: -5, ry: 0, speakers: ['patwari', 'hasnat'] },
  { x: -2, z: 21, ry: 0, speakers: ['jamaat'] },
  { x: -20, z: 23, ry: 0, speakers: ['fakhrul'] },
] as const;
/** The height of a stage's floor. */
export const STAGE_TOP = 0.9;

/** The border, at the east end of the main street, and who stands beyond it. */
export const BORDER = { x: 35, z: 2 } as const;
export const BEYOND = { x: 36.3, z: 2 } as const;

const SHIRTS = ['#f4f4ff', '#d9344a', '#2f7fd0', '#2f8f5b', '#ffd23c', '#7b3fa0', '#ff8a1f', '#3f63d8'] as const;
const SKINS = ['#b87a48', '#a96c41', '#c98d5a', '#94602f'] as const;

/** A crowd that stands and listens: seen from behind mostly, so it is made of very little. */
function listeners(p: Place): void {
  const { put, rand } = p;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 5; i++) {
      const x = -1.9 + i * 0.95 + (rand() - 0.5) * 0.25 + (row % 2) * 0.3;
      const z = 1.7 + row * 0.75 + (rand() - 0.5) * 0.2;
      const shirt = SHIRTS[(row * 3 + i) % SHIRTS.length];
      const skin = SKINS[(row + i) % SKINS.length];
      for (const side of [-0.09, 0.09]) put(pill(0.075, 0.4, 5), '#2b2b35', x + side, 0.3, z, { small: true });
      put(pill(0.22, 0.32, 6), shirt, x, 0.85, z, { view: false });
      put(ball(0.22, 7, 5), skin, x, 1.35, z, { view: false });
      put(ball(0.225, 7, 4), '#17121a', x, 1.43, z + 0.04, { sy: 0.75, small: true });
    }
}

/** A platform of boards with a banner behind, a microphone for each speaker, loudspeakers and the crowd. */
function stage(p: Place, title: string, note: string, color: string, mics: number): void {
  const { put, sign, block } = p;
  put(box(5, STAGE_TOP, 1.8), '#8a5a2b', 0, STAGE_TOP / 2, 0, { of: 'wood', view: false });
  put(box(5.1, 0.12, 1.9), color, 0, STAGE_TOP - 0.1, 0, { view: false });
  for (const x of [-2.6, 2.6]) rod(put, [x, 0, -0.9], [x, 5.6, -0.9], 0.06, '#8a5a2b');
  sign({ kind: 'board', words: title, note, bg: color }, 0, 5, -0.85, 5.2, 1.1);
  put(box(5.26, 1.16, 0.06), '#3b3947', 0, 5, -0.9, { view: false });
  for (let i = 0; i < mics; i++) {
    const x = (i - (mics - 1) / 2) * 1.9 + 0.35;
    rod(put, [x, STAGE_TOP, 0.65], [x, STAGE_TOP + 1.05, 0.55], 0.03, '#2a2a33', { small: true });
    put(ball(0.09, 10, 8), '#1d1420', x, STAGE_TOP + 1.1, 0.53, { small: true });
  }
  for (const x of [-3, 3]) {
    rod(put, [x, 0, 0.6], [x, 2.3, 0.6], 0.05, '#5c606e');
    put(tube(0.34, 0.1, 0.45, 14), '#ff4438', x, 2.4, 0.75, { rx: 1.5, view: false });
  }
  listeners(p);
  block(0, 0, 5.4, 1.9, { as: 'stall' });
  block(0, 2.5, 5.6, 2.3, { as: 'stall' });
}

/** A barrier across the road, the country's edge as far as this street goes. */
function border(p: Place): void {
  const { put, sign, block } = p;
  for (const z of [-7.6, 7.6]) put(box(0.5, 4.4, 0.5), '#f4f1e6', 0, 2.2, z, { of: 'concrete' });
  put(box(0.3, 0.9, 15.6), '#0b7f86', 0, 4.4, 0, { view: false });
  sign({ kind: 'board', words: 'বেনাপোল বর্ডার', note: 'ওপারে যাওয়া নিষেধ', bg: '#b5402f' }, -0.2, 4.4, 0, 5.6, 1.1, {
    ry: -Math.PI / 2,
  });
  // The striped boom, low enough to see who is over there.
  for (let i = 0; i < 20; i++)
    put(box(0.18, 0.18, 0.8), i % 2 ? '#ffffff' : '#d9343f', 0, 0.95, -7.6 + i * 0.8, { view: false });
  for (const z of [-4, 0, 4]) put(box(0.14, 0.9, 0.14), '#3b3947', 0, 0.45, z, { view: false });
  // Where she is off to.
  sign({ kind: 'board', words: 'দিল্লি →', note: 'সোজা রাস্তা', bg: '#2f5f9e' }, 2.6, 2.6, -4.6, 2.6, 0.9, {
    ry: -Math.PI / 2,
  });
  block(0, 0.2, 0.4, 16.4, { as: 'wall' });
  block(2.1, 0.2, 3.8, 16.4, { as: 'stall' });
}

/** The speeches and the border. */
export function buildRallies(s: StreetBuilder): void {
  const [ncp, jamaat, bnp] = STAGES;
  stage(s.at(ncp.x, 0, ncp.z, ncp.ry), 'এনসিপি-র মহাসমাবেশ', 'প্রধান অতিথি: মাইক', '#1b7f4d', 2);
  stage(s.at(jamaat.x, 0, jamaat.z, jamaat.ry), 'জামায়াতের জনসভা', 'ইনসাফের বাংলাদেশ চাই', '#0b5a61', 1);
  stage(s.at(bnp.x, 0, bnp.z, bnp.ry), 'বিএনপি-র জনসভা', 'সবার আগে বাংলাদেশ', '#0f6e4a', 1);
  border(s.at(BORDER.x, 0, BORDER.z));
}
