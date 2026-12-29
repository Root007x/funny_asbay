import type { NpcAiState } from '../types';
import { beginRun, showRun } from './running';

/** These are frightened already: they have begun to think of hiding, or have just come out of it. */
const FRIGHTENED = ['PANIC', 'HIDE', 'REACT'];

/**
 * Runs away from the player, or to where `data.FLEE` says, and calms down once far enough away. How, is up to `escape`.
 * Whoever sees a good hiding place on the way goes to HIDE.
 */
export const flee: NpcAiState = {
  enter(context) {
    if (!FRIGHTENED.includes(context.previous ?? '')) context.hideout.alarm();
    context.escape.begin(context.data.FLEE);
    beginRun(context);
  },
  update(context, dt) {
    const { escape, senses, config, data, mover, hideout } = context;
    if (escape.orders !== data.FLEE) escape.begin(data.FLEE);
    escape.update(dt);
    showRun(context, dt);
    if (escape.status === 'there' && data.FLEE.next) return data.FLEE.next;
    if (!senses.attentive || escape.underOrders) return null;
    if (!escape.safe) return hideout.seek() ? 'HIDE' : null;
    if (senses.awareness > config.calmAt) return null;
    escape.rest();
    return mover.speed ? null : 'IDLE';
  },
  exit({ escape }) {
    escape.end();
  },
};
