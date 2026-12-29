import type { NpcAiState } from '../types';
import { show } from './show';

/** Makes themselves small. The hiding place is in `data.HIDE`; nobody goes to one yet. */
export const hide: NpcAiState = {
  enter: (context) => void show(context, 'HIDE'),
  update: () => null,
  exit({ mover }) {
    mover.stop();
  },
};
