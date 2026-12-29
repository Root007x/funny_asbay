import type { NpcAiContext, NpcAiState } from '../types';
import { facePlayer, lasting, show } from './show';

function start(context: NpcAiContext): void {
  const clip = show(context, 'ALERT');
  context.left = lasting(context, 'ALERT', context.config.alertTime, clip);
}

/**
 * Has noticed something and stops. It takes a moment to sink in, for some more than for others; then they start, and
 * look, for as long as the clip lasts and as they are wary of the player. What follows is up to whoever asked for it;
 * NpcAiConfig.notices says when it is a panic.
 */
export const alert: NpcAiState = {
  enter(context) {
    const { data, senses, manners } = context;
    context.wait = data.ALERT.delay ?? 0;
    if (senses.attentive && manners.profile.turning.facesPlayer) facePlayer(context);
    if (context.wait > 0) show(context, 'IDLE');
    else start(context);
  },
  update(context, dt) {
    if (context.wait > 0) {
      context.wait -= dt;
      if (context.wait <= 0) start(context);
      return null;
    }
    context.left -= dt;
    if (context.left > 0) return null;
    const { data, senses, config } = context;
    if (data.ALERT.next) return data.ALERT.next;
    return senses.attentive && senses.awareness > config.calmAt ? null : config.alertNext;
  },
  exit(context) {
    context.wait = 0;
    context.mover.stop();
  },
};
