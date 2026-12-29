import type { AiState } from '../../config/npcAi';
import type { NpcAiContext, NpcAiState } from '../types';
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

/**
 * Runs away from the player, or to where `data.FLEE` says, and calms down once far enough away. How, is up to `escape`.
 */
export const flee: NpcAiState = {
  enter(context) {
    context.escape.begin(context.data.FLEE);
    // Here: for how long they have been slow.
    context.left = 0;
    context.gait = 'IDLE';
    context.gait = gait(context);
    context.style = null;
    show(context, context.gait);
  },
  update(context, dt) {
    const { escape, senses, config, data, mover, character, manners } = context;
    if (escape.orders !== data.FLEE) escape.begin(data.FLEE);
    escape.update(dt);
    // Standing is not slow: who sets off, sets off at a run.
    const slow = mover.speed > 0 && mover.speed < character.animation.speedOf('WALK') * WALKING;
    context.left = slow ? context.left + dt : 0;
    // Only changes: some clips would begin again.
    const now = gait(context);
    const style = now === 'FLEE' ? manners.style : null;
    if (now !== context.gait || style !== context.style) {
      Object.assign(context, { gait: now, style });
      // Every clip gets its time, or it would flicker.
      context.left = 0;
      show(context, now, style);
    }
    if (escape.status === 'there' && data.FLEE.next) return data.FLEE.next;
    if (!senses.attentive || escape.underOrders || !escape.safe || senses.awareness > config.calmAt) return null;
    escape.rest();
    return mover.speed ? null : 'IDLE';
  },
  exit({ escape }) {
    escape.end();
  },
};
