import { describe, expect, it } from 'vitest';
import { CAST, type CharacterKind } from '../../src/game/characters/cast';
import { CLIPS, type ClipName } from '../../src/game/characters/clips';
import { simpleFigure } from '../../src/game/characters/simpleFigure';

describe('the simple figures', () => {
  // three.js warns in the console about every track that finds nothing to move.
  it.each(Object.keys(CAST) as CharacterKind[])('%s has every joint that its clips move', (kind) => {
    const { root, clips } = simpleFigure(kind, false);
    for (const name of Object.keys(CLIPS) as ClipName[]) {
      const joints = new Set(clips(name)!.tracks.map((t) => t.name.split('.')[0]));
      for (const joint of joints) expect(root.getObjectByName(joint), `${name} moves ${joint}`).toBeDefined();
    }
  });
});
