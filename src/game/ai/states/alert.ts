import type { NpcAiState } from '../types';
import { lasting, show } from './show';

/**
 * Has noticed something and stops to look, for as long as the clip lasts and as they are wary of the player. What
 * follows is up to whoever asked for it; NpcAiConfig.notices says when it is a panic.
 */
export const alert: NpcAiState = {
  enter(context) {
    const clip = show(context, 'ALERT');
    context.left = lasting(context, 'ALERT', context.config.alertTime, clip);
  },
  update(context, dt) {
    context.left -= dt;
    if (context.left > 0) return null;
    const { data, senses, config } = context;
    if (data.ALERT.next) return data.ALERT.next;
    return senses.attentive && senses.awareness > config.calmAt ? null : config.alertNext;
  },
  exit() {},
};
