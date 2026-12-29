import type { NpcAiState } from '../types';
import { show } from './show';

/** Stands about, and after a while goes for a walk if there is a way to go. */
export const idle: NpcAiState = {
  enter(context) {
    const { config, random } = context;
    show(context, 'IDLE');
    context.left = config.restMin + random() * (config.restMax - config.restMin);
  },
  update(context, dt) {
    context.left -= dt;
    const { left, config, patrol } = context;
    return left <= 0 && config.patrol && patrol.stops.length > 1 ? 'PATROL' : null;
  },
  exit() {},
};
