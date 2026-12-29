import type { NpcAiState } from '../types';
import { lasting, show } from './show';

/** Has noticed something and stops to look. What it was, and what follows, is up to whoever asked for it. */
export const alert: NpcAiState = {
  enter(context) {
    const clip = show(context, 'ALERT');
    context.left = lasting(context, 'ALERT', context.config.alertTime, clip);
  },
  update(context, dt) {
    context.left -= dt;
    return context.left > 0 ? null : (context.data.ALERT.next ?? context.config.alertNext);
  },
  exit() {},
};
