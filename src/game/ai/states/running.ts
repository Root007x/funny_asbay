import type { AiState } from '../../config/npcAi';
import type { NpcAiContext } from '../types';
import { show } from './show';

/** Whoever runs, but slower than this many times their walk for this many seconds, walks; */
const WALKING = 1.2;
const SLOW_FOR = 0.35;
/** and runs again above this many times. */
const RUNNING = 1.7;

/** The state whose clips suit how they move at the moment. */
function gait({ mover, escape, character, gait, left }: NpcAiContext): AiState {
  if (!mover.speed && !mover.wantsToMove) return escape.status === 'cornered' ? 'PANIC' : 'IDLE';
  if (gait === 'PATROL') return mover.speed > character.animation.speedOf('WALK') * RUNNING ? 'FLEE' : 'PATROL';
  return left > SLOW_FOR ? 'PATROL' : 'FLEE';
}

/** For states in which people run. `context.left` is then the time for which they have been slow. */
export function beginRun(context: NpcAiContext): void {
  context.left = 0;
  context.gait = 'IDLE';
  context.gait = gait(context);
  context.style = null;
  show(context, context.gait);
}

/** Shows how they get on. Call it in every step, after whatever steers them. */
export function showRun(context: NpcAiContext, dt: number): void {
  const { mover, character, manners } = context;
  // Standing is not slow: who sets off, sets off at a run.
  const slow = mover.speed > 0 && mover.speed < character.animation.speedOf('WALK') * WALKING;
  context.left = slow ? context.left + dt : 0;
  // Only changes: some clips would begin again.
  const now = gait(context);
  const style = now === 'FLEE' ? manners.style : null;
  if (now === context.gait && style === context.style) return;
  Object.assign(context, { gait: now, style });
  // Every clip gets its time, or it would flicker.
  context.left = 0;
  show(context, now, style);
}
