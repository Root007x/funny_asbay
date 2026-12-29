import type { NpcAiState } from '../types';
import { lasting, show } from './show';

/** A short start. Then back to what was before, if the table allows it, or to standing about. */
export const react: NpcAiState = {
  enter(context) {
    const clip = show(context, 'REACT');
    context.left = lasting(context, 'REACT', context.config.reactTime, clip);
  },
  update(context, dt) {
    context.left -= dt;
    if (context.left > 0) return null;
    const { previous, config } = context;
    return previous && config.transitions.REACT.includes(previous) ? previous : 'IDLE';
  },
  exit() {},
};
