import type { NpcAiState } from '../types';
import { show } from './show';

/**
 * Makes themselves small where they are; whoever comes at a run slows down first. FLEE with a target brings them to a
 * hiding place. Nobody looks for one yet; the one they were told is in `data.HIDE`.
 */
export const hide: NpcAiState = {
  enter(context) {
    context.mover.halt();
    show(context, 'HIDE');
  },
  update: () => null,
  exit({ mover }) {
    mover.stop();
  },
};
