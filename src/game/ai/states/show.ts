import type { NpcState } from '../../characters/npc/types';
import type { AiState } from '../../config/npcAi';
import type { NpcAiContext } from '../types';

/**
 * Plays the best clip there is for a state, and says which. Without any, the figure goes on as before. rather: one to
 * try before the usual ones.
 */
export function show({ character, config }: NpcAiContext, state: AiState, rather?: NpcState | null): NpcState | null {
  if (rather && character.enter(rather, undefined, 'IDLE')) return rather;
  // Whatever plays once gives way to standing: what they did before, such as walking, is over.
  for (const clip of config.shows[state]) if (character.enter(clip, undefined, 'IDLE')) return clip;
  return null;
}

/** Seconds a state lasts: as told, else as set, else as long as its clip. */
export function lasting(
  { character, data }: NpcAiContext,
  state: AiState,
  usual: number | null,
  clip: NpcState | null,
) {
  return data[state].duration ?? usual ?? (clip ? character.animation.lengthOf(clip) : 1);
}

/** Turns on the spot to the player, if there is one. */
export function facePlayer({ body, mover, player }: NpcAiContext): void {
  const at = player();
  if (at) mover.run(Math.atan2(at.x - body.x, at.z - body.z), 0);
}
