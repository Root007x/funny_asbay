import type { NpcAiState } from '../types';
import { facePlayer, show } from './show';

/** Seconds before the end at which they work out where to run, and turn there. */
const TURN = 0.3;

/** Beside themselves with fear, on the spot. Then they run, unless they were told not to mind the player. */
export const panic: NpcAiState = {
  enter(context) {
    const { panicMin, panicMax } = context.movement;
    show(context, 'PANIC');
    context.left = context.data.PANIC.duration ?? panicMin + context.random() * (panicMax - panicMin);
    if (context.left <= TURN) context.escape.prepare(context.data.PANIC);
    // Somebody of whom one can expect it turns to the player first. There is always time left to turn round.
    else if (context.senses.attentive && context.manners.errs()) facePlayer(context);
  },
  update(context, dt) {
    const { senses, escape, data } = context;
    if (!senses.attentive) return null;
    const before = context.left;
    context.left -= dt;
    if (before > TURN && context.left <= TURN) escape.prepare(data.PANIC);
    return context.left <= 0 ? 'FLEE' : null;
  },
  exit({ escape }) {
    escape.end();
  },
};
