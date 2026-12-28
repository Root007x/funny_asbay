import type { Rng } from '../../core/random';
import type { NpcAppearance, NpcDefinition } from './types';

/** The usual looks of a character with some of them changed. */
export function dressed({ defaultAppearance }: NpcDefinition, changes: Partial<NpcAppearance> = {}): NpcAppearance {
  return { ...defaultAppearance, ...changes };
}

/** Other looks for a character, out of what its definition allows. The same chances give the same looks. */
export function variedAppearance(definition: NpcDefinition, random: Rng): NpcAppearance {
  const { hairstyles, accessories, colorVariations, proportionRange, defaultAppearance } = definition;
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const about = (range: number) => 1 + (random() * 2 - 1) * range;
  return {
    hair: pick(hairstyles),
    accessories: accessories.filter(() => random() < 0.6),
    colors: Object.fromEntries(Object.entries(colorVariations).map(([slot, colors]) => [slot, pick(colors)])),
    mood: defaultAppearance.mood,
    proportions: {
      height: about(proportionRange.height),
      width: about(proportionRange.width),
      head: about(proportionRange.head),
    },
  };
}
