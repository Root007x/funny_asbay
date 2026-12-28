import type { Character } from '../../bake.ts';
import { motionsOf } from '../motions.ts';
import { box, type Sculptor } from '../Sculptor.ts';

/** Where things worn on the face are looked for. */
export const HEAD_FRONT = box([-0.62, 0.62], [1.36, 2.1], [-0.5, 0.72]);
/** The usual black of hair. */
export const INK = '#1f1420';

/** Everything the baker needs. */
export const finish = (id: string, name: string, s: Sculptor, palette: Record<string, string>): Character => ({
  ...{ file: `npc/${id}.glb`, name, skeleton: s.skeleton, foot: s.build.foot, parts: s.parts, solids: s.solids },
  ...{ clips: motionsOf(id, s), palette, compact: true },
});
