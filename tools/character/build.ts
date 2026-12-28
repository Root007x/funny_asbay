/** Makes the figures in public/models: npm run build:character, or npm run build:character -- lazy for one. */
import { CLIPS } from './animations.ts';
import { bake, type Character } from './bake.ts';
import { sculpt, SOLIDS } from './body.ts';
import { PEOPLE } from './npc/people.ts';
import { JOINTS } from './skeleton.ts';

/** Only made when asked for, as sculpting takes a while. */
const FIGURES: Readonly<Record<string, () => Character>> = {
  'jharu-bhai': () => ({
    ...{ file: 'jharu-bhai.glb', name: 'JharuBhai', skeleton: JOINTS },
    ...{ parts: sculpt(), solids: SOLIDS, clips: CLIPS },
  }),
  ...PEOPLE,
};

const wanted = process.argv.slice(2);
for (const name of wanted) if (!(name in FIGURES)) throw new Error(`There is no figure "${name}".`);
for (const [name, make] of Object.entries(FIGURES)) if (!wanted.length || wanted.includes(name)) bake(make());
