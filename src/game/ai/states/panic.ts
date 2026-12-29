import type { NpcAiState } from '../types';
import { show } from './show';

/** Beside themselves with fear, on the spot, until told what to do. */
export const panic: NpcAiState = {
  enter: (context) => void show(context, 'PANIC'),
  update: () => null,
  exit() {},
};
