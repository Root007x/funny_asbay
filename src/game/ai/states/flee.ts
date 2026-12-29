import type { NpcAiState } from '../types';
import { show } from './show';

/**
 * Wants to get away. Where to is in `data.FLEE`, as a target or a direction. Nobody covers any ground yet: once ways to
 * escape are worked out, update() passes them to `mover`.
 */
export const flee: NpcAiState = {
  enter: (context) => void show(context, 'FLEE'),
  update: () => null,
  exit({ mover }) {
    mover.stop();
  },
};
